import { ITEMS } from './items';
import { topicOf, TOPICS } from './topics';

export interface Cell {
  text: string;
  marked: boolean;
  /** Mikor pipálták ki (ms). Régebbi pipáknál hiányzik. */
  at?: number;
}

/** Egy pipa változása: időpont, ha kipipálták, `false`, ha levették. A `true` régi, időpont nélküli pipa. */
export type Mark = number | boolean;

export const markOf = (cell: Cell): Mark => cell.marked && (cell.at ?? true);

export function applyMark(cell: Cell, mark: Mark): Cell {
  if (mark === false) return { text: cell.text, marked: false };
  if (mark === true) return { ...cell, marked: true };
  return { text: cell.text, marked: true, at: mark };
}

export const COLUMNS = 3;
export const CARD_SIZE = 12;

const STORAGE_KEY = 'xmas-bingo:board';

/** Állandó magú véletlen (mulberry32): minden telefonon ugyanazt a sorozatot adja. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * A mindenkinél azonos kiosztás. Minden téma elemei egyenletes közökkel kerülnek a sorba,
 * így egy-egy kártyára nagyjából az arányuknak megfelelő számú jut belőlük.
 */
function layOut(items: string[]): string[] {
  const random = seededRandom(20261225);
  const shuffle = <T>(list: T[]) =>
    list
      .map(value => ({ value, key: random() }))
      .sort((a, b) => a.key - b.key)
      .map(({ value }) => value);

  const spread = TOPICS.flatMap(({ id }) => {
    const own = shuffle(items.filter(text => topicOf(text) === id));
    const offset = random();
    return own.map((text, i) => ({ text, key: (i + offset) / own.length }));
  }).sort((a, b) => a.key - b.key);

  const cards: string[][] = [];
  for (let i = 0; i < spread.length; i += CARD_SIZE) {
    cards.push(shuffle(spread.slice(i, i + CARD_SIZE).map(({ text }) => text)));
  }
  return cards.flat();
}

const LAYOUT = layOut(ITEMS);

const emptyBoard = (): Cell[] => LAYOUT.map(text => ({ text, marked: false }));

/** A tábla 12-es kártyákra bontva; az értékek a táblabeli indexek. */
export function toCards(board: Cell[]): number[][] {
  const cards: number[][] = [];
  for (let start = 0; start < board.length; start += CARD_SIZE) {
    cards.push(board.slice(start, start + CARD_SIZE).map((_, i) => start + i));
  }
  return cards;
}

/** Néhány mezős maradék nem kártya, csak ráadás. */
export const isCard = (card: number[]) => card.length > COLUMNS;

/** Egy kártya kész sorai és oszlopai. Csonka utolsó kártyán csak a teljes hosszú sor és oszlop számít. */
export function completedLines(board: Cell[], card: number[]): number[][] {
  const lines: number[][] = [];
  for (let i = 0; i + COLUMNS <= card.length; i += COLUMNS) lines.push(card.slice(i, i + COLUMNS));
  for (let c = 0; c < COLUMNS; c++) {
    const column = card.filter((_, i) => i % COLUMNS === c);
    if (column.length === CARD_SIZE / COLUMNS) lines.push(column);
  }
  return lines.filter(line => line.every(i => board[i].marked));
}

/** Átfogalmazott elemek: régi szöveg → új szöveg, hogy a pipa ne vesszen el. */
const RENAMED: Record<string, string> = {
  '„Nem kellett volna!” (De kellett.)': '„Jaj, nem kellett volna!”',
  'Még mindig ferde a csúcsdísz, ba****': 'Még mindig ferde a csúcsdísz, bazmeg',
};

/** A mentett pipákat ráteszi a közös kiosztásra; a mentés saját sorrendje nem számít. */
export function reconcile(saved: unknown): Cell[] {
  if (!Array.isArray(saved)) return emptyBoard();
  const marked = new Map<string, Cell>();
  const present = new Set(saved.map(cell => cell?.text));
  for (const cell of saved) {
    const renamed = RENAMED[cell?.text];
    // Ha az új szöveg is benne van a mentésben, az a frissebb állapot.
    if (cell?.marked !== true || present.has(renamed)) continue;
    const text = renamed ?? cell.text;
    marked.set(text, Number.isFinite(cell.at) ? { text, marked: true, at: cell.at } : { text, marked: true });
  }
  return emptyBoard().map(cell => marked.get(cell.text) ?? cell);
}

export function loadBoard(): Cell[] {
  try {
    return reconcile(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return emptyBoard();
  }
}

export function saveBoard(board: Cell[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Privát módban nem biztos, hogy lehet menteni; a játék attól még megy.
  }
}
