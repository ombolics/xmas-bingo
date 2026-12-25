import { KEYWORDS } from './keywords';

/** Kis- és nagybetűtől, ékezettől független alak. */
export const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const words = (text: string) => normalize(text).match(/[\p{L}\d]+/gu) ?? [];

const STOP_WORDS = new Set(
  words('a az egy és is hogy nem van volt meg már de ha mert azt ezt ez aki ami amit valaki valami mi ki be el le fel'),
);

/** Szerkesztési távolság legfeljebb `max`-ig; felette max + 1. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Két felcserélt betű egyetlen hiba.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], beforePrevious[j - 2] + 1);
      }
    }
    beforePrevious = previous;
    previous = row;
  }
  return Math.min(previous[b.length], max + 1);
}

/** Két szó hasonlósága 0 és 1 között: ragozás, szóösszetétel és elírás is számít. */
function similarity(query: string, word: string): number {
  if (query === word) return 1;
  if (word.startsWith(query)) return query.length >= 3 ? 0.92 : 0.4;
  if (word.length >= 4 && query.startsWith(word)) return 0.88;
  let shared = 0;
  while (shared < query.length && query[shared] === word[shared]) shared++;
  const shorter = Math.min(query.length, word.length);
  if (shared >= 4 && shared >= shorter - 2 && shared / shorter >= 0.7) return 0.78;
  if (query.length >= 4 && word.includes(query)) return 0.72;
  if (query.length >= 5 && word.length >= 5) {
    const max = query.length >= 8 ? 2 : 1;
    // Az elgépelt szó lehet egy hosszabb, ragozott alak eleje is.
    if (distance(query, word, max) <= max || distance(query, word.slice(0, query.length), max) <= max) return 0.6;
  }
  return 0;
}

const KEYWORD_WEIGHT = 0.8;

/** A találatok indexei, a legjobb elöl. */
export function searchItems(query: string, texts: string[]): number[] {
  const all = words(query);
  const meaningful = all.filter(word => !STOP_WORDS.has(word));
  const terms = meaningful.length ? meaningful : all;
  if (!terms.length) return [];

  const phrase = normalize(query.trim());
  const scored = texts.map((text, index) => {
    const own = words(text);
    const related = words(KEYWORDS[text] ?? '');
    const sum = terms.reduce(
      (total, term) =>
        total +
        Math.max(
          0,
          ...own.map(word => similarity(term, word)),
          ...related.map(word => similarity(term, word) * KEYWORD_WEIGHT),
        ),
      0,
    );
    const bonus = phrase.length >= 3 && normalize(text).includes(phrase) ? 0.5 : 0;
    return { index, score: sum / terms.length + bonus };
  });
  const best = Math.max(...scored.map(hit => hit.score));
  const threshold = Math.max(0.35, best * 0.55);
  return scored
    .filter(hit => hit.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .map(hit => hit.index);
}
