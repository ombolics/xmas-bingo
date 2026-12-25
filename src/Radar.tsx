import { radarPoint, radarScale, type TopicProgress } from './progress';

const R = 92;

export default function Radar({ topics }: { topics: TopicProgress[] }) {
  const scale = radarScale(topics);
  const count = topics.length;
  const ring = (radius: number) => topics.map((_, i) => radarPoint(i, count, radius).join()).join(' ');
  const values = topics.map((t, i) => radarPoint(i, count, (t.done / (t.total || 1) / scale) * R));
  return (
    <figure className="radar">
      <svg
        viewBox="-172 -128 344 256"
        role="img"
        aria-label="Haladás témánként; a számok a lenti listában is ott vannak"
      >
        {[0.5, 1].map(step => (
          <polygon key={step} className="ring" points={ring(R * step)} />
        ))}
        {topics.map((topic, i) => {
          const [x, y] = radarPoint(i, count, R);
          return <line key={topic.id} className="ring" x2={x} y2={y} />;
        })}
        <polygon className="area" points={values.map(p => p.join()).join(' ')} />
        {topics.map((topic, i) => {
          const [x, y] = radarPoint(i, count, R + 12);
          const anchor = Math.abs(x) < 5 ? 'middle' : x > 0 ? 'start' : 'end';
          const shift = Math.abs(x) < 5 ? (y < 0 ? -14 : 10) : 0;
          return (
            <g key={topic.id}>
              <circle className="dot" cx={values[i][0]} cy={values[i][1]} r="4.5" />
              <text x={x} y={y + shift} textAnchor={anchor}>
                {topic.name}
                <tspan x={x} dy="13" className="count">
                  {topic.done}/{topic.total}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>A külső kör a téma {scale * 100}%-a.</figcaption>
    </figure>
  );
}
