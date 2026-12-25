import { ITEMS } from '../src/items';
import { KEYWORDS } from '../src/keywords';

interface Env {
  DB: D1Database;
  AI: Ai;
  LIMITER: RateLimit;
  CREATE_LIMITER: RateLimit;
  ALLOWED_ORIGINS: string;
}

interface Cell {
  text: string;
  marked: boolean;
  /** Mikor pipálták ki (ms). */
  at?: number;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const MAX_BODY = 60_000;
const KNOWN = new Set(ITEMS);
const MODEL = '@cf/baai/bge-m3';
const MAX_HITS = 6;
const MIN_SCORE = 0.5;

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
const randomHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer as ArrayBuffer);
const sha256 = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

function parseBoard(value: any, known = KNOWN): Cell[] {
  if (
    !Array.isArray(value) ||
    value.length > 500 ||
    !value.every(c => typeof c?.text === 'string' && c.text.length <= 200 && typeof c.marked === 'boolean')
  ) {
    throw new HttpError(400, 'Hibás tábla.');
  }
  const latest = Date.now() + 24 * 60 * 60 * 1000; // a telefon órája siethet
  // Csak létező mezőt tárolunk, így az adatbázist nem lehet tetszőleges szöveggel teleírni.
  const cells = new Map(value.filter(c => known.has(c.text)).map(c => [c.text, c]));
  return [...cells.values()].map(c =>
    c.marked && Number.isInteger(c.at) && c.at > 0 && c.at < latest
      ? { text: c.text, marked: true, at: c.at }
      : { text: c.text, marked: c.marked },
  );
}

const playerId = async (nameKey: string) => (await sha256(`id:${nameKey}`)).slice(0, 16);

async function openSession(env: Env, nameKey: string) {
  const token = randomHex(32);
  await env.DB.prepare('INSERT INTO sessions (token_hash, name_key, created_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), nameKey, Date.now())
    .run();
  return token;
}

/** Új mentés; a böngésző vagy a saját link nyitja. */
async function register(env: Env, body: any) {
  const board = parseBoard(body?.board);
  const key = ` ${randomHex(16)}`;
  await env.DB.prepare(
    `INSERT INTO players (name_key, name, pin_salt, pin_hash, board, updated_at) VALUES (?, '', '', '', ?, ?)`,
  )
    .bind(key, JSON.stringify(board), Date.now())
    .run();
  return { id: await playerId(key), name: '', token: await openSession(env, key) };
}

/** Saját link: tartós kulcs, amelyből bármelyik eszköz új belépést nyithat. */
async function createLink(env: Env, nameKey: string) {
  const key = randomHex(16);
  await env.DB.prepare('INSERT INTO sessions (token_hash, name_key, created_at) VALUES (?, ?, ?)')
    .bind(await sha256(`link:${key}`), nameKey, Date.now())
    .run();
  return { key };
}

/** Kiszivárgott link esetére: minden link és más belépés megszűnik, csak a kérő eszköz marad bent. */
async function resetLink(env: Env, nameKey: string, tokenHash: string) {
  await env.DB.prepare('DELETE FROM sessions WHERE name_key = ? AND token_hash <> ?').bind(nameKey, tokenHash).run();
  return createLink(env, nameKey);
}

async function openLink(env: Env, body: any) {
  const key = typeof body?.key === 'string' ? body.key : '';
  const row = await env.DB.prepare(
    `SELECT p.name_key, p.name, p.board FROM sessions s JOIN players p ON p.name_key = s.name_key
     WHERE s.token_hash = ?`,
  )
    .bind(await sha256(`link:${key}`))
    .first<{ name_key: string; name: string; board: string }>();
  if (!row) throw new HttpError(404, 'Ez a link nem jó. Nézd meg, hogy a teljes linket nyitottad-e meg!');
  return {
    id: await playerId(row.name_key),
    name: row.name,
    token: await openSession(env, row.name_key),
    board: JSON.parse(row.board),
  };
}

async function authenticate(env: Env, request: Request) {
  const token = request.headers.get('Authorization')?.match(/^Bearer (\w+)$/)?.[1];
  const tokenHash = token ? await sha256(token) : '';
  const session = await env.DB.prepare('SELECT name_key FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<{ name_key: string }>();
  if (!session) throw new HttpError(401, 'Lépj be újra!');
  return { nameKey: session.name_key, tokenHash };
}

/** Olvas, módosít, ír. Ha közben egy másik eszköz is mentett, újrapróbálja. */
async function changeBoard(env: Env, nameKey: string, change: (board: Cell[]) => Cell[]) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await env.DB.prepare('SELECT name, board, rev FROM players WHERE name_key = ?')
      .bind(nameKey)
      .first<{ name: string; board: string; rev: number }>();
    if (!row) throw new HttpError(503, 'Most nem sikerült menteni.');
    const board = change(JSON.parse(row.board));
    const { meta } = await env.DB.prepare(
      'UPDATE players SET board = ?, rev = rev + 1, updated_at = ? WHERE name_key = ? AND rev = ?',
    )
      .bind(JSON.stringify(board), Date.now(), nameKey, row.rev)
      .run();
    if (meta.changes) return { id: await playerId(nameKey), name: row.name, board };
  }
  throw new HttpError(503, 'Most nem sikerült menteni.');
}

function applyMarks(board: Cell[], marks: any): Cell[] {
  if (typeof marks !== 'object' || marks === null) throw new HttpError(400, 'Hibás pipák.');
  // Az érték időpont, ha kipipálták, `false`, ha levették; a `true` régebbi klienstől jön.
  const apply = (cell: { text: string; marked?: boolean; at?: number }): any => {
    const mark = marks[cell.text];
    if (typeof mark === 'number') return { text: cell.text, marked: true, at: mark };
    if (mark === true) return cell.marked ? cell : { text: cell.text, marked: true, at: Date.now() };
    return { text: cell.text, marked: mark };
  };
  const stored = new Set(board.map(cell => cell.text));
  // Új elem, amit a mentett tábla még nem ismer.
  const added = Object.keys(marks).filter(text => !stored.has(text));
  return parseBoard(
    [
      ...board.map(cell => (Object.hasOwn(marks, cell.text) ? apply(cell) : cell)),
      ...added.map(text => apply({ text })),
    ],
    new Set([...KNOWN, ...stored]),
  ); // az átnevezett mezők régi néven tárolt pipái is maradnak
}

/* ---------- Jelentés szerinti keresés ---------- */

let itemVectors: Promise<Int8Array[]> | undefined;

async function embed(env: Env, texts: string[]): Promise<Int8Array[]> {
  const { data } = (await env.AI.run(MODEL, { text: texts })) as { data: number[][] };
  return data.map(vector => {
    const length = Math.hypot(...vector);
    return Int8Array.from(vector, x => Math.max(-127, Math.min(127, Math.round((x / length) * 512))));
  });
}

/** Az elemek vektorai egyszer készülnek el, utána az adatbázisból jönnek. */
async function loadItemVectors(env: Env): Promise<Int8Array[]> {
  const documents = ITEMS.map(text => (KEYWORDS[text] ? `${text} (${KEYWORDS[text]})` : text));
  const key = await sha256(MODEL + '\n' + documents.join('\n'));
  const cached = await env.DB.prepare('SELECT data FROM vectors WHERE key = ?').bind(key).first<{ data: string }>();
  if (cached) {
    const bytes = Int8Array.from(atob(cached.data), c => c.charCodeAt(0));
    const size = bytes.length / ITEMS.length;
    return ITEMS.map((_, i) => bytes.subarray(i * size, (i + 1) * size));
  }
  const vectors: Int8Array[] = [];
  for (let i = 0; i < documents.length; i += 50) vectors.push(...(await embed(env, documents.slice(i, i + 50))));
  const binary = vectors.map(v => String.fromCharCode(...new Uint8Array(v.buffer))).join('');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM vectors'),
    env.DB.prepare('INSERT INTO vectors (key, data) VALUES (?, ?)').bind(key, btoa(binary)),
  ]);
  return vectors;
}

function cosine(a: Int8Array, b: Int8Array) {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return dot / Math.sqrt(aa * bb || 1);
}

async function search(env: Env, body: any) {
  const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 100) : '';
  if (query.length < 3) return { hits: [], scores: [] };
  itemVectors ??= loadItemVectors(env).catch(error => {
    itemVectors = undefined;
    throw error;
  });
  const [vectors, [target]] = await Promise.all([itemVectors, embed(env, [query])]);
  const ranked = vectors
    .map((vector, i) => ({ text: ITEMS[i], score: cosine(vector, target) }))
    .filter(hit => hit.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_HITS);
  return { hits: ranked.map(hit => hit.text), scores: ranked.map(hit => Math.round(hit.score * 1000) / 1000) };
}

/* ---------- Útvonalak ---------- */

/** IPv6-nál a /64-es hálózat számít, mert azon belül bárki szabadon válthat címet. */
function clientKey(request: Request) {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const groups = head.split(':').filter(Boolean);
  const rest = tail ? tail.split(':').filter(Boolean) : [];
  if (tail !== undefined) while (groups.length + rest.length < 8) groups.push('0');
  return [...groups, ...rest].slice(0, 4).join(':');
}

async function route(request: Request, env: Env): Promise<unknown> {
  const ip = clientKey(request);
  if (!(await env.LIMITER.limit({ key: ip })).success)
    throw new HttpError(429, 'Egy kicsit lassabban! Próbáld újra egy perc múlva.');

  const path = `${request.method} ${new URL(request.url).pathname}`;
  const limitCreation = async () => {
    if (!(await env.CREATE_LIMITER.limit({ key: ip })).success)
      throw new HttpError(429, 'Egy kicsit lassabban! Próbáld újra egy perc múlva.');
  };
  const readBody = async () => {
    if (Number(request.headers.get('Content-Length')) > MAX_BODY) throw new HttpError(413, 'Túl nagy kérés.');
    const text = await request.text();
    if (text.length > MAX_BODY) throw new HttpError(413, 'Túl nagy kérés.');
    try {
      return JSON.parse(text);
    } catch {
      throw new HttpError(400, 'Hibás kérés.');
    }
  };

  switch (path) {
    case 'POST /players':
      await limitCreation();
      return register(env, await readBody());
    case 'POST /link/reset': {
      const { nameKey, tokenHash } = await authenticate(env, request);
      return resetLink(env, nameKey, tokenHash);
    }
    case 'POST /link': {
      const { nameKey } = await authenticate(env, request);
      return createLink(env, nameKey);
    }
    case 'POST /link/open':
      return openLink(env, await readBody());
    case 'POST /search':
      return search(env, await readBody());
    case 'DELETE /session': {
      const { tokenHash } = await authenticate(env, request);
      await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
      return {};
    }
    case 'GET /board': {
      const { nameKey } = await authenticate(env, request);
      const row = await env.DB.prepare('SELECT name, board FROM players WHERE name_key = ?')
        .bind(nameKey)
        .first<{ name: string; board: string }>();
      if (!row) throw new HttpError(503, 'Most nem sikerült. Próbáld újra!');
      return { id: await playerId(nameKey), name: row.name, board: JSON.parse(row.board) };
    }
    case 'PUT /board': {
      const { nameKey } = await authenticate(env, request);
      const board = parseBoard((await readBody())?.board);
      return changeBoard(env, nameKey, () => board);
    }
    case 'PATCH /board': {
      const { nameKey } = await authenticate(env, request);
      const marks = (await readBody())?.marks;
      return changeBoard(env, nameKey, board => applyMarks(board, marks));
    }
    default:
      throw new HttpError(404, 'Nincs ilyen oldal.');
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const headers: Record<string, string> = {
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    };
    if (env.ALLOWED_ORIGINS.split(',').includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, PATCH, DELETE';
      headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
      headers['Access-Control-Max-Age'] = '86400';
    }
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      return Response.json(await route(request, env), { headers });
    } catch (error) {
      if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status, headers });
      console.error(error);
      return Response.json({ error: 'Most nem sikerült. Próbáld újra!' }, { status: 500, headers });
    }
  },
} satisfies ExportedHandler<Env>;
