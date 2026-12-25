const CARDS = [
  ['Szóvicc', 'Jól keresel?', 'Trump'],
  ['ÁVH', 'A mákos az igazi', 'Home office'],
  ['Putyin', 'Kezdő pálinka', 'Abortusz'],
  ['Megrepedt a bejgli', 'Önkény!!', 'Elásott pénz'],
  ['Clint Eastwood', 'Ukránok', 'Migránsok'],
];
/** Kártya és mező, amelyet a klip sorban kipipál. */
const TAPS = [
  { card: 0, cell: 1 },
  { card: 3, cell: 0 },
  { card: 1, cell: 2 },
];

/** Klip: fel-le görget a kártyák között, és hol itt, hol ott pipál. */
export default function PickClip() {
  return (
    <svg className="clip" viewBox="0 0 300 150">
      <g className="pick-list">
        {CARDS.map((cells, card) => (
          <g key={card} transform={`translate(0 ${card * 75})`}>
            <text x="8" y="15" fontSize="11" fill="#fff6e3">
              {card + 1}. kártya
            </text>
            {cells.map((text, cell) => {
              const tap = TAPS.findIndex(t => t.card === card && t.cell === cell) + 1;
              const x = 8 + cell * 96;
              return (
                <g key={text} className={tap ? `pick pick-${tap}` : undefined}>
                  <rect x={x} y="22" width="92" height="46" rx="7" fill="#fff6e3" />
                  {tap > 0 && <path className="pick-tick" d={`M${x + 32} 46l10 10 20-22`} pathLength="1" />}
                  <text className="pick-text" x={x + 46} y="48" fontSize="9.500" fill="#3a1219" textAnchor="middle">
                    {text}
                  </text>
                  {tap > 0 && <circle className="pick-tap" cx={x + 46} cy="45" r="15" />}
                </g>
              );
            })}
          </g>
        ))}
      </g>
    </svg>
  );
}
