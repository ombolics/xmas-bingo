import { useState, type CSSProperties, type ReactNode, type Ref } from 'react';

const STORAGE_KEY = 'xmas-bingo:tutorial';

export function tutorialSeen() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return true; // Ha nem tudjuk megjegyezni, ne ugorjon fel minden alkalommal.
  }
}

const Tick = () => (
  <svg className="tick" viewBox="0 0 24 24">
    <path d="M5 13l5 5L19 7" pathLength="1" />
  </svg>
);

const Demo = ({ text, className = '' }: { text: string; className?: string }) => (
  <div className={`cell ${className}`}>
    <Tick />
    <span className="label">{text}</span>
  </div>
);

const SLIDES: { title: string; text: string; scene: ReactNode }[] = [
  {
    title: 'Pipáld ki, ami megtörtént',
    text: 'Elhangzott vagy megtörtént valami a mezők közül? Koppints rá. Ha tévedtél, még egy koppintás leveszi.',
    scene: (
      <div className="grid">
        <Demo text="Szóvicc" />
        <Demo text="Megrepedt a bejgli" className="play" />
        <Demo text="Jól keresel?" />
      </div>
    ),
  },
  {
    title: 'Gyűjts bingót',
    text: 'Egy kártyán egy teljes sor vagy oszlop már bingó. Közben szinteket és jelvényeket is szerzel.',
    scene: (
      <div className="grid">
        <Demo text="Die Hard" className="play win" />
        <Demo text="Home office" className="play win second" />
        <Demo text="Langyi háttérzene" className="play win third" />
      </div>
    ),
  },
  {
    title: 'Keress rá, ha nem látod',
    text: 'Írd be a kereső mezőbe, mi történt. Az elütést és a rokon szavakat is érti.',
    scene: (
      <div className="scene-search">
        <div className="fake-input">
          <span>részeg</span>
        </div>
        <div className="grid">
          <Demo text="Kezdő pálinka" className="appear" />
          <Demo text="Ki van töltve, azt már meg kell inni!" className="appear second" />
        </div>
      </div>
    ),
  },
  {
    title: 'Mutasd meg, hol tartasz',
    text: 'Az „Eredményem” alatt látod a témáidat és a karácsonyfádat, amin minden pipa meggyújt egy díszt. Képet is készíthetsz belőlük. A mentés magától megy, a „Mentésem” gombbal másik telefonon is folytathatod.',
    scene: (
      <svg className="scene-chart" viewBox="0 0 300 110">
        <polygon className="ring" points="75,5 125,55 75,105 25,55" />
        <polygon className="area" points="75,20 108,55 75,82 50,55" />
        <path className="branch" d="M225 8V104M225 32H200M225 32H250M225 58H185M225 58H265M225 84H170M225 84H280" />
        {[
          [225, 8],
          [200, 32],
          [265, 58],
          [170, 84],
          [250, 32],
          [185, 58],
          [280, 84],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="7" style={{ '--i': i } as CSSProperties} />
        ))}
      </svg>
    ),
  },
];

export default function Tutorial({ ref }: { ref: Ref<HTMLDialogElement> }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;
  return (
    <dialog
      ref={ref}
      className="tall tutorial"
      tabIndex={-1}
      aria-labelledby="tutorial-title"
      onClose={() => {
        setIndex(0);
        try {
          localStorage.setItem(STORAGE_KEY, '1');
        } catch {
          // Legfeljebb legközelebb is megjelenik.
        }
      }}
    >
      <div className="sheet">
        <div key={index} className="scene" aria-hidden="true">
          {slide.scene}
        </div>
        <div className="slide-text" aria-live="polite">
          <h2 id="tutorial-title">{slide.title}</h2>
          <p>{slide.text}</p>
        </div>
        <div className="dots" role="img" aria-label={`${index + 1}. oldal a ${SLIDES.length}-ből`}>
          {SLIDES.map((item, i) => (
            <span key={item.title} className={i === index ? 'on' : undefined} />
          ))}
        </div>
        <div className="choices">
          <button type="button" className="quiet" onClick={event => event.currentTarget.closest('dialog')?.close()}>
            {isLast ? 'Bezárás' : 'Kihagyom'}
          </button>
          <button
            type="button"
            className="primary"
            onClick={event => (isLast ? event.currentTarget.closest('dialog')?.close() : setIndex(index + 1))}
          >
            {isLast ? 'Kezdjük!' : 'Tovább'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
