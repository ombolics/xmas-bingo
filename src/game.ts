import { ITEMS } from './items';

export interface Cell {
  text: string;
  marked: boolean;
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

/** Kis- és nagybetűtől, ékezettől független alak a kereséshez. */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export function loadBoard(): Cell[] {
  const fresh = shuffleBoard();
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!Array.isArray(saved)) return fresh;
    // Ha változott az elemlista, a megmaradt elemek és pipáik a helyükön maradnak.
    const known = new Map<string, Cell>();
    for (const cell of saved) {
      if (ITEMS.includes(cell?.text)) known.set(cell.text, { text: cell.text, marked: cell.marked === true });
    }
    return [...known.values(), ...fresh.filter(cell => !known.has(cell.text))];
  } catch {
    return fresh;
  }
}

export function saveBoard(board: Cell[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
  } catch {
    // Privát módban nem biztos, hogy lehet menteni; a játék attól még megy.
  }
}
