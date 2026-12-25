import { useState, type PointerEvent } from 'react';
import { formatTime, type Step } from './progress';
import { TOPICS } from './topics';

const LEFT = 104;
const RIGHT = 334;
const LANE = 21;
const HEIGHT = TOPICS.length * LANE;

interface Props {
  path: Step[];
  /** Régi pipák, amelyeknek nem ismert a sorrendje. */
  untimed: number;
  /** A radaron kijelölt téma. */
  highlight: number | null;
}

/** Útvonal: melyik téma melyik után jött. Balról jobbra a pipák sorrendje, soronként egy téma. */
export default function Path({ path, untimed, highlight }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const last = path.length - 1;
  const current = Math.min(picked ?? last, last);
  const x = (i: number) => (last ? LEFT + (i / last) * (RIGHT - LEFT) : (LEFT + RIGHT) / 2);
  const y = (step: Step) => (step.topic + 0.5) * LANE;

  if (!path.length) {
    return (
      <section className="path">
        <h3>Útvonal</h3>
        <p>Itt rajzolódik ki, mi után mi következett. A következő pipádtól indul.</p>
      </section>
    );
  }

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    if (event.type === 'pointermove' && !event.buttons && event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * 344;
    setPicked(Math.max(0, Math.min(last, Math.round(((at - LEFT) / (RIGHT - LEFT)) * last))));
  };
  const step = path[current];
  const radius = path.length > 60 ? 2 : path.length > 30 ? 2.8 : 4;

  return (
    <section className="path">
      <h3>Útvonal</h3>
      <svg viewBox={`0 0 344 ${HEIGHT}`} aria-hidden="true" onPointerDown={pick} onPointerMove={pick}>
        {TOPICS.map((topic, i) => (
          <g key={topic.id} className={i === highlight ? 'lane on' : 'lane'}>
            <line x1={LEFT} x2={RIGHT} y1={(i + 0.5) * LANE} y2={(i + 0.5) * LANE} />
            <text x={LEFT - 12} y={(i + 0.5) * LANE + 4} textAnchor="end">
              {topic.name}
            </text>
          </g>
        ))}
        <polyline points={path.map((s, i) => `${x(i)},${y(s)}`).join(' ')} />
        {path.map((s, i) => (
          <circle key={s.text} cx={x(i)} cy={y(s)} r={s.topic === highlight ? radius + 1.5 : radius} />
        ))}
        <line className="cursor" x1={x(current)} x2={x(current)} y1="0" y2={HEIGHT} />
        <circle className="current" cx={x(current)} cy={y(step)} r="6.5" />
      </svg>
      {last > 0 && (
        <input
          type="range"
          min={0}
          max={last}
          value={current}
          aria-label="Lépés az útvonalon"
          aria-valuetext={`${current + 1}. pipa: ${step.text}`}
          onChange={event => setPicked(Number(event.target.value))}
        />
      )}
      <div className="detail">
        <strong>
          {current + 1}. {step.text}
        </strong>
        <p>
          {TOPICS[step.topic].name}, {formatTime(step.at)}
        </p>
      </div>
      {untimed > 0 && <p className="note">{untimed} korábbi pipa sorrendje nem ismert, ezek nincsenek az ábrán.</p>}
    </section>
  );
}
