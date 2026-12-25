import type { Progress } from './progress';

/** A fa saját koordinátái; a képernyő és a letölthető kép is ezt nagyítja. */
export const TREE = { width: 344, height: 372, trunk: 172, starY: 17, top: 66, tier: 84, row: 17 };

/** Szintenként a bal és a jobb ág témája; lefelé egyre több mező, így lesz fenyő alakja. */
const TIERS = [
  ['faggatozas', 'kepernyo'],
  ['nosztalgia', 'ajandek'],
  ['kaosz', 'beszolas'],
  ['kaja', 'politika'],
];

export interface TreeNode {
  x: number;
  y: number;
  /** Ahonnan az ág idáig ér. */
  from: [number, number];
  topic: number;
  /** A téma felénél lévő dísz: ez adja a téma jelvényét. */
  milestone: boolean;
  /** A kipipált mező, ha a dísz már ég. */
  text?: string;
  at?: number;
  /** Hányadik pipa volt összesen; régi, időpont nélküli pipánál nincs. */
  order?: number;
}

export interface Branch {
  topic: number;
  x: number;
  y: number;
  side: -1 | 1;
}

/** Minden téma egy ág. A díszek a törzstől kifelé, a pipák sorrendjében gyulladnak ki. */
export function buildTree({ topics, path }: Progress): { branches: Branch[]; nodes: TreeNode[] } {
  const branches: Branch[] = [];
  const nodes: TreeNode[] = [];
  const order = new Map(path.map((step, i) => [step.text, i]));
  TIERS.forEach((pair, tier) =>
    pair.forEach((id, i) => {
      const topic = topics.findIndex(t => t.id === id);
      const { total, items } = topics[topic];
      const side = i ? 1 : -1;
      const y = TREE.top + tier * TREE.tier;
      branches.push({ topic, side, y: y - TREE.row - 13, x: TREE.trunk + side * 12 });

      // A régi pipák sorrendje nem ismert, de az időpontosaknál biztosan nem későbbiek.
      const lit = [...items].sort((a, b) => (order.get(a) ?? -1) - (order.get(b) ?? -1));
      // A hosszú ág sűrűbb, hogy kiférjen.
      const spacing = Math.min(20, 150 / Math.ceil(total / 3));
      for (let slot = 0; slot < total; slot++) {
        // Oszloponként egy dísz az ágon, belőle egy-egy hajtás fel és le.
        const x = (column: number) => TREE.trunk + side * (column + 1) * spacing;
        const column = Math.floor(slot / 3);
        const twig = slot % 3;
        const text = lit[slot];
        const step = text === undefined ? undefined : order.get(text);
        nodes.push({
          topic,
          x: x(column) + (twig ? side * spacing * 0.3 : 0),
          y: y + [0, -TREE.row, TREE.row][twig],
          from: twig ? [x(column), y] : [column ? x(column - 1) : TREE.trunk, y],
          milestone: slot === Math.ceil(total / 2) - 1,
          text,
          at: step === undefined ? undefined : path[step].at,
          order: step === undefined ? undefined : step + 1,
        });
      }
    }),
  );
  return { branches, nodes };
}

/** Ötágú csillag pontjai. */
export const starPoints = (x: number, y: number, radius: number): [number, number][] =>
  Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? radius * 0.45 : radius;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r];
  });
