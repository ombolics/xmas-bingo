import { useEffect, useRef, useState } from 'react';
import { reconcile, shuffleBoard, type Cell } from './game';

const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
const STORAGE_KEY = 'xmas-bingo:account';

/** A név + kódos mentés csak akkor látszik, ha van mögötte szerver. */
export const accountsEnabled = API_URL !== '';

interface Account {
  name: string;
  token: string;
  /** Még el nem küldött pipák; net nélkül itt gyűlnek. */
  marks: Record<string, boolean>;
  /** Újrakeverés után a teljes táblát kell elküldeni. A szám azonosítja a keverést. */
  replace: number;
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
  const [name, setName] = useState<string | null>(() => (account.current = loadAccount())?.name ?? null);
  const [sync, setSync] = useState<SyncState>('saved');
  const boardRef = useRef(board);
  boardRef.current = board;
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef(0);

  const store = (next: Account | null) => {
    account.current = next;
    setName(next?.name ?? null);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Mentés nélkül a belépés csak az oldal bezárásáig él.
    }
  };

  const hasPending = (a: Account) => a.replace > 0 || Object.keys(a.marks).length > 0;

  const adopt = (saved: unknown, marks: Record<string, boolean>) =>
    setBoard(reconcile(saved).map(cell => ({ ...cell, marked: marks[cell.text] ?? cell.marked })));

  /** Elküldi, ami függőben van, majd átveszi a szerver állapotát. */
  const run = async () => {
    for (;;) {
      const current = account.current;
      if (!current) return;
      const { token, replace } = current;
      const marks = { ...current.marks };
      setSync('saving');
      try {
        const { board: saved } = replace
          ? await api<{ board: unknown }>('PUT', '/board', { board: boardRef.current }, token)
          : Object.keys(marks).length
            ? await api<{ board: unknown }>('PATCH', '/board', { marks }, token)
            : await api<{ board: unknown }>('GET', '/board', undefined, token);
        const latest = account.current as Account | null;
        if (latest?.token !== token) return;
        const left = Object.fromEntries(Object.entries(latest.marks).filter(([text, on]) => marks[text] !== on));
        const next = { ...latest, marks: left, replace: latest.replace === replace ? 0 : latest.replace };
        store(next);
        if (!next.replace) adopt(saved, left);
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

  const flushSoon = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 500);
  };

  useEffect(() => {
    if (!accountsEnabled) return;
    const refresh = () => {
      if (!account.current) return;
      if (!document.hidden || hasPending(account.current)) void flush();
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

  return {
    name,
    sync,

    recordMark(text: string, marked: boolean) {
      const current = account.current;
      if (!current) return;
      store({ ...current, marks: { ...current.marks, [text]: marked } });
      flushSoon();
    },

    recordShuffle() {
      const current = account.current;
      if (!current) return;
      store({ ...current, marks: {}, replace: Date.now() });
      flushSoon();
    },

    /** `false`, ha még nincs ilyen nevű játékos. */
    async signIn(playerName: string, pin: string, keepMarks: boolean): Promise<boolean> {
      try {
        const result = await api<{ name: string; token: string; board: unknown }>('POST', '/session', {
          name: playerName,
          pin,
        });
        const marks: Record<string, boolean> = {};
        if (keepMarks) for (const cell of boardRef.current) if (cell.marked) marks[cell.text] = true;
        store({ name: result.name, token: result.token, marks, replace: 0 });
        adopt(result.board, marks);
        void flush();
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return false;
        throw error;
      }
    },

    async register(playerName: string, pin: string) {
      const result = await api<{ name: string; token: string }>('POST', '/players', {
        name: playerName,
        pin,
        board: boardRef.current,
      });
      store({ name: result.name, token: result.token, marks: {}, replace: 0 });
      setSync('saved');
    },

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
