export interface Theme {
  name: string;
  background: string;
  ink: string;
  /** Kisebb feliratok. */
  muted: string;
  accent: string;
  /** Felirat a kiemelő színen. */
  onAccent: string;
  /** Rácsok, még sötét díszek és ágak. */
  line: string;
  snow: string;
}

/** Karácsonyi paletták a megosztható kártyákhoz. */
export const THEMES: Theme[] = [
  {
    name: 'Áfonya',
    background: '#5c1020',
    ink: '#fff6e3',
    muted: '#f3d3c8',
    accent: '#f4c55c',
    onAccent: '#3a1219',
    line: '#4b9a7c',
    snow: '#fff1e0',
  },
  {
    name: 'Fenyő',
    background: '#0f3d2e',
    ink: '#fff6e3',
    muted: '#cfe3d4',
    accent: '#ffcf70',
    onAccent: '#33220a',
    line: '#5fa386',
    snow: '#ffffff',
  },
  {
    name: 'Éjféli mise',
    background: '#14213d',
    ink: '#f7f3e8',
    muted: '#c9d3ea',
    accent: '#ffd166',
    onAccent: '#2a2005',
    line: '#6482b8',
    snow: '#ffffff',
  },
  {
    name: 'Friss hó',
    background: '#fff6e3',
    ink: '#3a1219',
    muted: '#6e4a44',
    accent: '#b3202f',
    onAccent: '#ffffff',
    line: '#6f9a83',
    snow: '#e2c99a',
  },
  {
    name: 'Mézeskalács',
    background: '#6b3a16',
    ink: '#fff3dc',
    muted: '#f3d9b5',
    accent: '#ffe08a',
    onAccent: '#40210a',
    line: '#c08a52',
    snow: '#ffffff',
  },
  {
    name: 'Jégvirág',
    background: '#d7eaf0',
    ink: '#12303f',
    muted: '#3b5c6b',
    accent: '#0f5f73',
    onAccent: '#ffffff',
    line: '#6b97a8',
    snow: '#ffffff',
  },
  {
    name: 'Forralt bor',
    background: '#3d1a4a',
    ink: '#fdeffa',
    muted: '#e2c6e8',
    accent: '#ff9ec4',
    onAccent: '#3d1030',
    line: '#9468ad',
    snow: '#ffffff',
  },
  {
    name: 'Piros masni',
    background: '#a81c2b',
    ink: '#fff6e3',
    muted: '#ffdcd4',
    accent: '#ffe08a',
    onAccent: '#4a0a12',
    line: '#e58a8f',
    snow: '#ffffff',
  },
];

/** Háttérminták; a színektől függetlenül sorsolódnak. */
export const PATTERNS = ['ho', 'csillag', 'csik', 'konfetti'] as const;
export type Pattern = (typeof PATTERNS)[number];

export interface Style {
  theme: Theme;
  pattern: Pattern;
}

const shuffled = <T>(list: readonly T[]): T[] =>
  list
    .map(value => ({ value, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ value }) => value);

/** `count` különböző stílus: más-más színek, és amíg lehet, más-más minta. */
export function pickStyles(count: number): Style[] {
  const patterns = shuffled(PATTERNS);
  return shuffled(THEMES)
    .slice(0, count)
    .map((theme, i) => ({ theme, pattern: patterns[i % patterns.length] }));
}
