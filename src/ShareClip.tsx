const CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const FAN = [
  { background: '#0f3d2e', accent: '#ffcf70' },
  { background: '#3d1a4a', accent: '#ff9ec4' },
  { background: '#fff6e3', accent: '#b3202f' },
];

/** Rövid „klip”: rázoomol az alsó sávra, aztán a megosztás ikonra, végül kiteríti a kártyákat. */
export default function ShareClip() {
  return (
    <svg className="clip" viewBox="0 0 300 170">
      <g className="shot shot-1">
        <rect x="96" y="4" width="108" height="162" rx="12" fill="#5c1020" stroke="#fff6e3" strokeWidth="2" />
        {CELLS.map(i => (
          <rect
            key={i}
            x={103 + (i % 3) * 32}
            y={14 + Math.floor(i / 3) * 30}
            width="29"
            height="26"
            rx="3"
            fill={i === 1 || i === 5 ? '#14513d' : '#fff6e3'}
          />
        ))}
        <path d="M97 132h106v22a11 11 0 0 1-11 11h-84a11 11 0 0 1-11-11z" fill="#5c1020" />
        <rect x="102" y="138" width="96" height="22" rx="8" fill="#f4c55c" />
        <circle cx="113" cy="149" r="6.5" fill="none" stroke="#3a1219" strokeWidth="1.500" />
        <text x="124" y="148" fontSize="7" fill="#3a1219">
          Eredményem
        </text>
        <text x="124" y="156" fontSize="5" fill="#3a1219">
          Bejgliszedő
        </text>
        <path d="M188 145l4 4-4 4" fill="none" stroke="#3a1219" strokeWidth="1.500" strokeLinecap="round" />
        <circle className="tap" cx="178" cy="148" r="9" />
      </g>
      <g className="shot shot-2">
        <rect x="70" y="14" width="160" height="170" rx="12" fill="#fff6e3" />
        <text x="82" y="37" fontSize="12" fill="#3a1219">
          Bejgliszedő
        </text>
        <circle cx="190" cy="33" r="11" fill="#5c1020" />
        <g stroke="#fff6e3" strokeWidth="1.500" fill="none">
          <path d="M187 32l6-3.500M187 34l6 3.500" />
          <circle cx="185.500" cy="33" r="2.200" />
          <circle cx="194.500" cy="28" r="2.200" />
          <circle cx="194.500" cy="38" r="2.200" />
        </g>
        <path d="M212 29l8 8M220 29l-8 8" stroke="#3a1219" strokeWidth="2" strokeLinecap="round" />
        <path d="M150 62l36 26-14 42h-44l-14-42z" fill="none" stroke="#dcc7a0" />
        <path d="M150 76l22 15-6 25-28 4-8-28z" fill="rgb(20 81 61 / 0.3)" stroke="#14513d" strokeWidth="2" />
        <circle className="tap" cx="190" cy="33" r="13" />
      </g>
      <g className="shot shot-3">
        {FAN.map(({ background, accent }, i) => (
          <g key={background} className={`fan fan-${i + 1}`}>
            <rect x="112" y="22" width="76" height="126" rx="8" fill={background} />
            <text x="150" y="62" fontSize="30" fill={accent} textAnchor="middle">
              {[46, 12, 7][i]}
            </text>
            <path
              d="M150 76V134M150 90h-14M150 90h14M150 106h-20M150 106h20M150 122h-26M150 122h26"
              stroke={accent}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
