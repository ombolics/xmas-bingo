import { ITEMS } from './items';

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

export function shuffleBoard(items = ITEMS): Cell[] {
  const board = items.map(text => ({ text, marked: false }));
  for (let i = board.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [board[i], board[j]] = [board[j], board[i]];
  }
  return board;
}

/** A tábla 12-es kártyákra bontva; az értékek a táblabeli indexek. */
export function toCards(board: Cell[]): number[][] {
  const cards: number[][] = [];
  for (let start = 0; start < board.length; start += CARD_SIZE) {
    cards.push(board.slice(start, start + CARD_SIZE).map((_, i) => start + i));
  }
  return cards;
}

/** Egy kártya kész sorai és oszlopai. Csonka utolsó kártyán csak teljes sor számít. */
export function completedLines(board: Cell[], card: number[]): number[][] {
  const lines: number[][] = [];
  for (let i = 0; i + COLUMNS <= card.length; i += COLUMNS) lines.push(card.slice(i, i + COLUMNS));
  if (card.length === CARD_SIZE) {
    for (let c = 0; c < COLUMNS; c++) lines.push(card.filter((_, i) => i % COLUMNS === c));
  }
  return lines.filter(line => line.every(i => board[i].marked));
}

/** Átfogalmazott elemek: régi szöveg → új szöveg, hogy a pipa ne vesszen el. */
const RENAMED: Record<string, string> = {
  'Még mindig ferde a csúcsdísz, ba****': 'Még mindig ferde a csúcsdísz, bazmeg',
};

/** Mentett táblát igazít a mostani elemlistához; a megmaradt elemek a helyükön maradnak. */
export function reconcile(saved: unknown): Cell[] {
  const fresh = shuffleBoard();
  if (!Array.isArray(saved)) return fresh;
  const known = new Map<string, Cell>();
  for (const cell of saved) {
    const text = RENAMED[cell?.text] ?? cell?.text;
    if (ITEMS.includes(text)) {
      const marked = cell.marked === true;
      known.set(text, marked && Number.isFinite(cell.at) ? { text, marked, at: cell.at } : { text, marked });
    }
  }
  return [...known.values(), ...fresh.filter(cell => !known.has(cell.text))];
}

export function loadBoard(): Cell[] {
  try {
    return reconcile(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return shuffleBoard();
  }
}

export function saveBoard(board: Cell[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Privát módban nem biztos, hogy lehet menteni; a játék attól még megy.
  }
}
