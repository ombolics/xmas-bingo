import { radarPoint, radarScale, type TopicProgress } from './progress';

const R = 92;

interface Props {
  topics: TopicProgress[];
  selected: number | null;
  onSelect: (topic: number | null) => void;
}

export default function Radar({ topics, selected, onSelect }: Props) {
  const scale = radarScale(topics);
  const count = topics.length;
  const ring = (radius: number) => topics.map((_, i) => radarPoint(i, count, radius).join()).join(' ');
  const values = topics.map((t, i) => radarPoint(i, count, (t.done / (t.total || 1) / scale) * R));
  const topic = selected === null ? null : topics[selected];
  return (
    <figure className="radar">
      <svg viewBox="-172 -128 344 256" role="group" aria-label="Haladás témánként">
        {[0.5, 1].map(step => (
          <polygon key={step} className="ring" points={ring(R * step)} />
        ))}
        {topics.map((item, i) => {
          const [x, y] = radarPoint(i, count, R);
          return <line key={item.id} className={i === selected ? 'ring on' : 'ring'} x2={x} y2={y} />;
        })}
        <polygon className="area" points={values.map(p => p.join()).join(' ')} />
        {topics.map((item, i) => {
          const [x, y] = radarPoint(i, count, R + 12);
          const anchor = Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end';
          const shift = Math.abs(x) < 5 ? (y < 0 ? -14 : 10) : 0;
          // Az egész körcikk érinthető, a felirattal együtt.
          const edges = [i - 0.5, i + 0.5].map(at => radarPoint(at, count, 240).join()).join(' ');
          const toggle = () => onSelect(i === selected ? null : i);
          return (
            <g
              key={item.id}
              className={i === selected ? 'topic on' : 'topic'}
              role="button"
              tabIndex={0}
              aria-pressed={i === selected}
              aria-label={`${item.name}: ${item.done} a ${item.total} mezőből`}
              onClick={toggle}
              onKeyDown={event => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                toggle();
              }}
            >
              <polygon className="hit" points={`0,0 ${edges}`} />
              <circle className="dot" cx={values[i][0]} cy={values[i][1]} r={i === selected ? 7 : 4.5} />
              <text x={x} y={y + shift} textAnchor={anchor}>
                {item.name}
                <tspan x={x} dy="13" className="count">
                  {item.done}/{item.total}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        A külső kör a téma {scale * 100}%-a. {!topic && 'Koppints egy témára!'}
      </figcaption>
      {topic && (
        <div className="detail" aria-live="polite">
          <strong>
            {topic.name}: {topic.done}/{topic.total}
          </strong>
          {topic.items.length ? (
            <ul>
              {topic.items.map(text => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : (
            <p>Itt még nincs pipád.</p>
          )}
        </div>
      )}
    </figure>
  );
}
