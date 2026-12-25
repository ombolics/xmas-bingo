import { CARD_SIZE, completedLines, toCards, type Cell } from './game';
import { TOPICS, topicOf } from './topics';

const LEVELS = [
  { from: 0, name: 'Kezdő angyalka' },
  { from: 8, name: 'Bejgliszedő' },
  { from: 20, name: 'Fa alatti megfigyelő' },
  { from: 40, name: 'Családi diplomata' },
  { from: 65, name: 'Ünnepi túlélő' },
  { from: 95, name: 'Karácsonyi veterán' },
  { from: Infinity, name: 'A karácsony legendája' }, // az összes mező
];

export interface TopicProgress {
  id: string;
  name: string;
  done: number;
  total: number;
  /** A kipipált mezők szövege. */
  items: string[];
}

export interface Badge {
  id: string;
  name: string;
  hint: string;
  earned: boolean;
}

export interface Step {
  text: string;
  at: number;
  /** A téma sorszáma a TOPICS listában. */
  topic: number;
}

/** A pipák sorrendben. Az időpont nélküli, régi pipák kimaradnak, mert a sorrendjük nem ismert. */
function computePath(board: Cell[]): Step[] {
  return board
    .flatMap(({ text, marked, at }) =>
      marked && at ? [{ text, at, topic: TOPICS.findIndex(topic => topic.id === topicOf(text)) }] : [],
    )
    .sort((a, b) => a.at - b.at);
}

/** Pipák száma naponta, a telefon saját ideje szerint. */
export function computeDays(path: Step[]): { label: string; count: number }[] {
  const days = new Map<string, number>();
  for (const { at } of path) {
    const label = new Date(at).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' });
    days.set(label, (days.get(label) ?? 0) + 1);
  }
  return [...days].map(([label, count]) => ({ label, count }));
}

/** Időpont röviden, például „dec. 25. 14:05”. */
export const formatTime = (at: number) =>
  new Date(at).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Minden a táblából számolódik, ezért a mentéssel együtt magától szinkronban van. */
export function computeProgress(board: Cell[]) {
  const marked = board.filter(cell => cell.marked).length;
  const cards = toCards(board);
  const bingos = cards.reduce((sum, card) => sum + completedLines(board, card).length, 0);
  const fullCards = cards.filter(card => card.length === CARD_SIZE && card.every(i => board[i].marked)).length;

  const starts = LEVELS.map(level => Math.min(level.from, board.length));
  const level = starts.findLastIndex(from => marked >= from);
  const next = LEVELS[level + 1] ? { name: LEVELS[level + 1].name, left: starts[level + 1] - marked } : null;
  const ratio = next ? (marked - starts[level]) / (starts[level + 1] - starts[level]) : 1;

  const topics: TopicProgress[] = TOPICS.map(({ id, name }) => {
    const cells = board.filter(cell => topicOf(cell.text) === id);
    const items = cells.filter(cell => cell.marked).map(cell => cell.text);
    return { id, name, done: items.length, total: cells.length, items };
  });

  const badges: Badge[] = [
    { id: 'bingo', name: 'Első bingó', hint: 'Egy teljes sor vagy oszlop', earned: bingos >= 1 },
    { id: 'bingo5', name: 'Bingógép', hint: '5 bingó', earned: bingos >= 5 },
    { id: 'card', name: 'Telt ház', hint: 'Egy teljes kártya', earned: fullCards >= 1 },
    { id: 'all', name: 'Mindenevő', hint: 'Minden témából legalább egy', earned: topics.every(t => t.done > 0) },
    ...topics.map((topic, i) => ({
      id: topic.id,
      name: TOPICS[i].badge,
      hint: `${topic.name}: a mezők fele`,
      earned: topic.total > 0 && topic.done * 2 >= topic.total,
    })),
  ];

  return {
    marked,
    total: board.length,
    bingos,
    level,
    levelName: LEVELS[level].name,
    next,
    ratio,
    topics,
    badges,
    path: computePath(board),
  };
}

export type Progress = ReturnType<typeof computeProgress>;

/** A radar külső körének értéke: a legkisebb lépték, amelybe minden téma belefér. */
export function radarScale(topics: TopicProgress[]) {
  const max = Math.max(...topics.map(topic => topic.done / (topic.total || 1)));
  return [0.25, 0.5, 1].find(step => max <= step) ?? 1;
}

/** Az `i`. tengely pontja a középponttól `radius` távolságra; az első tengely felfelé mutat. */
export function radarPoint(i: number, count: number, radius: number): [number, number] {
  const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}
