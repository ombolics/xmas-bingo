import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { formatTime, type Progress } from './progress';
import { buildTree, starPoints, TREE } from './tree';

interface Props {
  progress: Progress;
  /** A radaron kijelölt téma; a többi ág elhalványul. */
  highlight: number | null;
}

const points = (list: [number, number][]) => list.map(p => p.join()).join(' ');

export default function SkillTree({ progress, highlight }: Props) {
  const { branches, nodes } = useMemo(() => buildTree(progress), [progress]);
  const count = progress.path.length;
  /** Hány (ismert sorrendű) pipa látszik; `null` = mind. */
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const shown = Math.min(step ?? count, count);

  useEffect(() => {
    if (!playing) return;
    if (shown >= count) return setPlaying(false);
    // A teljes lejátszás legfeljebb kb. 12 másodperc.
    const timer = window.setTimeout(() => setStep(shown + 1), Math.min(450, 12000 / count));
    return () => clearTimeout(timer);
  }, [playing, shown, count]);

  const isLit = (i: number) => nodes[i].text !== undefined && (nodes[i].order ?? 0) <= shown;
  const latest = nodes.findIndex(node => node.order === shown);
  const current = picked ?? (latest >= 0 ? latest : null);
  const node = current === null ? null : nodes[current];

  const pick = (event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * TREE.width;
    const y = ((event.clientY - box.top) / box.height) * TREE.height;
    // A díszek kicsik, ezért a legközelebbit választjuk.
    const distances = nodes.map(n => Math.hypot(n.x - x, n.y - y));
    const nearest = distances.indexOf(Math.min(...distances));
    setPicked(distances[nearest] < 24 ? nearest : null);
  };

  const topic = node && progress.topics[node.topic];
  return (
    <section className="tree">
      <h3>Karácsonyfám</h3>
      <p>Minden pipa meggyújt egy díszt a témája ágán, abban a sorrendben, ahogy jöttek.</p>
      <svg viewBox={`0 0 ${TREE.width} ${TREE.height}`} aria-hidden="true" onClick={pick}>
        <line className="trunk" x1={TREE.trunk} x2={TREE.trunk} y1={TREE.starY} y2={TREE.height - 8} />
        {nodes.map((n, i) => (
          <line
            key={i}
            className={`twig${isLit(i) ? ' lit' : ''}${highlight !== null && n.topic !== highlight ? ' dim' : ''}`}
            x1={n.from[0]}
            y1={n.from[1]}
            x2={n.x}
            y2={n.y}
          />
        ))}
        {nodes.map((n, i) => {
          const className = `bauble${isLit(i) ? ' lit' : ''}${highlight !== null && n.topic !== highlight ? ' dim' : ''}`;
          return n.milestone ? (
            <polygon key={i} className={className} points={points(starPoints(n.x, n.y, 9.5))} />
          ) : (
            <circle key={i} className={className} cx={n.x} cy={n.y} r="5.5" />
          );
        })}
        {node && <circle className="current" cx={node.x} cy={node.y} r="10.5" />}
        <polygon
          className={progress.marked === progress.total ? 'bauble lit' : 'bauble'}
          points={points(starPoints(TREE.trunk, TREE.starY, 14))}
        />
        {branches.map(branch => {
          const { name, done, total } = progress.topics[branch.topic];
          return (
            <text
              key={branch.topic}
              className={highlight !== null && branch.topic !== highlight ? 'dim' : undefined}
              x={branch.x}
              y={branch.y}
              textAnchor={branch.side < 0 ? 'end' : 'start'}
            >
              {name} {done}/{total}
            </text>
          );
        })}
      </svg>
      {count > 1 && (
        <div className="player">
          <button
            type="button"
            className="quiet"
            onClick={() => {
              setPicked(null);
              if (!playing && shown >= count) setStep(0);
              setPlaying(!playing);
            }}
          >
            {playing ? 'Állj' : 'Lejátszás'}
          </button>
          <input
            type="range"
            min={0}
            max={count}
            value={shown}
            aria-label="Hányadik pipánál tartott a fa"
            aria-valuetext={latest >= 0 ? `${shown}. pipa: ${nodes[latest].text}` : 'A kezdet'}
            onChange={event => {
              setPlaying(false);
              setPicked(null);
              setStep(Number(event.target.value));
            }}
          />
        </div>
      )}
      <div className="detail">
        {node && topic && current !== null && isLit(current) ? (
          <>
            <strong>
              {node.order && `${node.order}. `}
              {node.text}
            </strong>
            <p>
              {topic.name}, {node.at ? formatTime(node.at) : 'korábbi pipa, az időpontja nem ismert'}
              {node.milestone && '. Ez a dísz hozta meg a téma jelvényét!'}
            </p>
          </>
        ) : node && topic ? (
          <>
            <strong>{topic.name}: ez a dísz még nem ég</strong>
            <p>{node.milestone ? 'Ha idáig eljutsz, megkapod a téma jelvényét.' : 'Pipálj tovább ebben a témában!'}</p>
          </>
        ) : (
          <p>Koppints egy díszre, és kiderül, mi gyújtotta meg.</p>
        )}
      </div>
    </section>
  );
}
