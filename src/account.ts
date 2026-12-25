import { useEffect, useRef, useState } from 'react';
import { applyMark, markOf, reconcile, shuffleBoard, type Cell, type Mark } from './game';

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const STORAGE_KEY = 'xmas-bingo:account';

/** A szerveres mentés csak akkor látszik, ha van mögötte szerver. */
export const accountsEnabled = API_URL !== '';

interface Account {
  /** A mentés azonosítója; név adásakor megváltozik. */
  id?: string;
  /** Üres, amíg a játékos nem ad nevet. */
  name: string;
  token: string;
  /** A saját link kulcsa, ha már kért ilyet. */
  linkKey?: string;
  /** Még el nem küldött pipák; net nélkül itt gyűlnek. */
  marks: Record<string, Mark>;
  /** Újrakeverés után a teljes táblát kell elküldeni. A szám azonosítja a keverést. */
  replace: number;
}

interface Saved {
  id: string;
  name: string;
  board: unknown;
}

/** Megnyitott, de még át nem vett mentés. */
export interface OpenedLink extends Saved {
  token: string;
}

export type SyncState = 'saved' | 'saving' | 'offline';

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function api<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive: true,
    });
  } catch {
    throw new ApiError(0, 'Nincs kapcsolat. Próbáld újra!');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'Most nem sikerült. Próbáld újra!');
  return data as T;
}

/** Jelentés szerinti találatok a szervertől: elemszövegek, a legjobb elöl. */
export async function semanticSearch(query: string): Promise<string[]> {
  if (!accountsEnabled) return [];
  try {
    return (await api<{ hits: string[] }>('POST', '/search', { query })).hits;
  } catch {
    return []; // A helyi kereső enélkül is működik.
  }
}

function loadAccount(): Account | null {
  if (!accountsEnabled) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return typeof saved?.token === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export function useAccount(board: Cell[], setBoard: (board: Cell[]) => void) {
  const account = useRef<Account | null>(null);
  const [saved, setSaved] = useState<Account | null>(() => (account.current = loadAccount()));
  const [sync, setSync] = useState<SyncState>('saved');
  const boardRef = useRef(board);
  boardRef.current = board;
  const running = useRef<Promise<void> | null>(null);
  const creating = useRef<Promise<void> | null>(null);
  const timer = useRef(0);

  const store = (next: Account | null) => {
    account.current = next;
    setSaved(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Mentés nélkül a belépés csak az oldal bezárásáig él.
    }
  };

  const hasPending = (a: Account) => a.replace > 0 || Object.keys(a.marks).length > 0;

  const adopt = (saved: unknown, marks: Record<string, Mark>) =>
    setBoard(reconcile(saved).map(cell => (cell.text in marks ? applyMark(cell, marks[cell.text]) : cell)));

  /** Elküldi, ami függőben van, majd átveszi a szerver állapotát. */
  const run = async () => {
    for (;;) {
      const current = account.current;
      if (!current) return;
      const { token, replace } = current;
      const marks = { ...current.marks };
      setSync('saving');
      try {
        const remote = replace
          ? await api<Saved>('PUT', '/board', { board: boardRef.current }, token)
          : Object.keys(marks).length
            ? await api<Saved>('PATCH', '/board', { marks }, token)
            : await api<Saved>('GET', '/board', undefined, token);
        const latest = account.current as Account | null;
        if (latest?.token !== token) return;
        const left = Object.fromEntries(Object.entries(latest.marks).filter(([text, on]) => marks[text] !== on));
        const next = {
          ...latest,
          ...(remote.name || !latest.name ? { id: remote.id, name: remote.name } : {}),
          marks: left,
          replace: latest.replace === replace ? 0 : latest.replace,
        };
        store(next);
        if (!next.replace) adopt(remote.board, left);
        if (!hasPending(next)) return setSync('saved');
      } catch (error) {
        // Lejárt belépés: a tábla a telefonon megmarad, csak újra be kell lépni.
        if (error instanceof ApiError && error.status === 401) {
          if (account.current?.token === token) store(null);
          return;
        }
        return setSync('offline');
      }
    }
  };

  const flush = (): Promise<void> => {
    clearTimeout(timer.current);
    running.current ??= run().finally(() => (running.current = null));
    return running.current;
  };

  /** Név nélküli mentést hoz létre, ha még nincs semmilyen. */
  const ensureSaved = (): Promise<void> => {
    if (account.current) return Promise.resolve();
    creating.current ??= (async () => {
      const sent = boardRef.current;
      const { id, name, token } = await api<OpenedLink>('POST', '/players', { board: sent });
      // Közben beléphetett valaki, vagy jöhetett új pipa.
      if (account.current) return;
      const changed = boardRef.current !== sent;
      store({ id, name, token, marks: {}, replace: changed ? Date.now() : 0 });
      setSync('saved');
      if (changed) void flush();
    })().finally(() => (creating.current = null));
    return creating.current;
  };

  const syncNow = () => {
    if (account.current) return void flush();
    // Üres játékból nem csinálunk mentést.
    if (boardRef.current.some(cell => cell.marked)) ensureSaved().catch(() => setSync('offline'));
  };

  const syncSoon = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(syncNow, 500);
  };

  useEffect(() => {
    if (!accountsEnabled) return;
    const refresh = () => {
      if (!document.hidden || (account.current && hasPending(account.current))) syncNow();
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, []);

  /** Átvált egy másik mentésre; a `marks` pipái hozzáadódnak. */
  const switchTo = ({ id, name, token, board: remote }: OpenedLink, keepMarks: boolean) => {
    const marks: Record<string, Mark> = {};
    if (keepMarks) for (const cell of boardRef.current) if (cell.marked) marks[cell.text] = markOf(cell);
    store({ id, name, token, marks, replace: 0 });
    adopt(remote, marks);
    void flush();
  };

  return {
    /** Van-e már szerveres mentés, névvel vagy név nélkül. */
    isSaved: saved !== null,
    name: saved?.name || null,
    sync,

    recordMark(cell: Cell) {
      const current = account.current;
      if (current) store({ ...current, marks: { ...current.marks, [cell.text]: markOf(cell) } });
      if (accountsEnabled) syncSoon();
    },

    /** Az egész tábla cserélődött (keverés vagy visszavonás). */
    recordBoard() {
      const current = account.current;
      if (current) store({ ...current, marks: {}, replace: Date.now() });
      if (accountsEnabled) syncSoon();
    },

    /** `false`, ha még nincs ilyen nevű játékos. */
    async signIn(playerName: string, pin: string, keepMarks: boolean): Promise<boolean> {
      try {
        switchTo(await api<OpenedLink>('POST', '/session', { name: playerName, pin }), keepMarks);
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return false;
        throw error;
      }
    },

    /** Nevet és kódot ad a mostani mentésnek. */
    async claimName(playerName: string, pin: string) {
      await ensureSaved();
      const token = account.current!.token;
      const claimed = await api<{ id: string; name: string }>('PUT', '/name', { name: playerName, pin }, token);
      if (account.current?.token === token) store({ ...account.current, ...claimed });
    },

    /** A saját link kulcsa; az első kérésnél jön létre. */
    async getLinkKey(): Promise<string> {
      await ensureSaved();
      const current = account.current!;
      if (current.linkKey) return current.linkKey;
      const { key } = await api<{ key: string }>('POST', '/link', {}, current.token);
      if (account.current?.token === current.token) store({ ...account.current, linkKey: key });
      return key;
    },

    /** Megnyit egy saját linket. `null`, ha ez a telefon már ugyanazt a mentést használja. */
    async openLink(key: string): Promise<OpenedLink | null> {
      const opened = await api<OpenedLink>('POST', '/link/open', { key });
      if (account.current?.id !== opened.id) return opened;
      void api('DELETE', '/session', undefined, opened.token).catch(() => {});
      return null;
    },

    switchTo,

    async signOut() {
      await flush();
      // Ha közben új pipa jött egy futó mentés mellé, az is menjen fel.
      if (account.current && hasPending(account.current)) await flush();
      const current = account.current;
      if (current) {
        if (hasPending(current)) throw new Error('Van még mentetlen pipád, de nincs kapcsolat. Próbáld később!');
        void api('DELETE', '/session', undefined, current.token).catch(() => {});
      }
      store(null);
      setBoard(shuffleBoard());
    },
  };
}
