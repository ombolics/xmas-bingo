import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';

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
        <Demo text="Clint Eastwood" className="play win" />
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
    text: 'A menüben, az „Eredményem” alatt látod a témáidat és a karácsonyfádat, amin minden pipa meggyújt egy díszt. Képként meg is oszthatod. A mentés magától megy, nézz vissza másnap is!',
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

interface Props {
  ref: Ref<HTMLDialogElement>;
  open: boolean;
  onClose: () => void;
  /** A végigjátszott bemutató után. */
  onFinish: () => void;
}

/** Nem ugorható át, és a gomb csak az oldal animációja után enged tovább. */
export default function Tutorial({ ref, open, onClose, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [locked, setLocked] = useState(true);
  const sceneRef = useRef<HTMLDivElement>(null);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  useEffect(() => {
    if (!open) return;
    let current = true;
    const unlock = () => current && setLocked(false);
    // Ha a böngésző felfüggesztené az animációt, akkor se ragadjon be a gomb.
    const fallback = window.setTimeout(unlock, 5000);
    const animations = sceneRef.current?.getAnimations?.({ subtree: true }) ?? [];
    void Promise.allSettled(animations.map(animation => animation.finished)).then(unlock);
    return () => {
      current = false;
      clearTimeout(fallback);
    };
  }, [open, index]);

  const advance = (dialog: HTMLDialogElement | null) => {
    setLocked(true);
    if (!isLast) return setIndex(index + 1);
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Legfeljebb legközelebb is megjelenik.
    }
    dialog?.close();
    onFinish();
  };

  return (
    <dialog
      ref={ref}
      className="tall tutorial"
      tabIndex={-1}
      aria-labelledby="tutorial-title"
      onCancel={event => event.preventDefault()}
      onClose={() => {
        setIndex(0);
        setLocked(true);
        onClose();
      }}
    >
      {open && (
        <div className="sheet">
          <div key={index} ref={sceneRef} className="scene" aria-hidden="true">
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
          <button
            type="button"
            className="wide"
            disabled={locked}
            onClick={event => advance(event.currentTarget.closest('dialog'))}
          >
            {isLast ? 'Kezdjük!' : 'Tovább'}
          </button>
        </div>
      )}
    </dialog>
  );
}
