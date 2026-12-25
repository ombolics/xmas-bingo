import { useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import Carousel from './Carousel';
import { CARD_SIZE } from './game';
import { ITEMS } from './items';
import PickClip from './PickClip';
import ShareClip from './ShareClip';

const STORAGE_KEY = 'xmas-bingo:tutorial';

export function tutorialSeen() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return true; // Ha nem tudjuk megjegyezni, ne ugorjon fel minden alkalommal.
  }
}

const CARD_COUNT = Math.ceil(ITEMS.length / CARD_SIZE);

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
    title: 'Pipálj bármelyik kártyán',
    text: `Mind a ${CARD_COUNT} kártya a tiéd. Ha elhangzott vagy megtörtént valami, koppints rá, bárhol is van. Nem kell sorban haladnod, és még egy koppintás leveszi a pipát.`,
    scene: <PickClip />,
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
    title: 'Nézd, hogy nő a fád',
    text: 'Minden pipa meggyújt egy díszt a karácsonyfádon. A mentés magától megy, nézz vissza másnap is!',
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
  {
    title: 'Oszd meg a kártyádat',
    text: 'Koppints lent az „Eredményem” gombra, aztán a megosztás ikonra. Válassz egy kártyát, és már küldheted is.',
    scene: <ShareClip />,
  },
];

interface Props {
  ref: Ref<HTMLDialogElement>;
  open: boolean;
  onClose: () => void;
  /** A végigjátszott bemutató után. */
  onFinish: () => void;
}

/** Oldalra húzva lapozható, és csak az utolsó oldalról lehet kilépni. */
export default function Tutorial({ ref, open, onClose, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const isLast = index === SLIDES.length - 1;

  const finish = (dialog: HTMLDialogElement | null) => {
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
      aria-label="Hogyan működik?"
      onCancel={event => event.preventDefault()}
      onClose={() => {
        setIndex(0);
        onClose();
      }}
    >
      {open && (
        <div className="sheet">
          <Carousel
            label="Bemutató"
            index={index}
            onIndex={setIndex}
            slides={SLIDES.map((slide, i) => ({
              key: slide.title,
              label: slide.title,
              content: (
                <>
                  {/* Új kulccsal az animáció elölről indul, amikor az oldal sorra kerül. */}
                  <div key={i === index ? 'on' : 'off'} className="scene" aria-hidden="true">
                    {slide.scene}
                  </div>
                  <h2>{slide.title}</h2>
                  <p>{slide.text}</p>
                </>
              ),
            }))}
          />
          {isLast ? (
            <button type="button" className="wide" onClick={event => finish(event.currentTarget.closest('dialog'))}>
              Kezdjük!
            </button>
          ) : (
            <p className="swipe-hint">
              <span aria-hidden="true">‹</span> Húzd oldalra <span aria-hidden="true">›</span>
            </p>
          )}
        </div>
      )}
    </dialog>
  );
}
