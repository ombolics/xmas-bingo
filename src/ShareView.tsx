import { useEffect, useState } from 'react';
import Carousel from './Carousel';
import type { Progress } from './progress';
import { CARD_COUNT, drawCards, type ShareCard } from './shareImage';
import SheetHeader from './SheetHeader';
import Toast from './Toast';
import { pickStyles } from './themes';

interface Props {
  progress: Progress;
  playerName: string;
  onBack: () => void;
}

/** Több különböző kártya véletlen stílusban; oldalra húzva lehet választani. */
export default function ShareView({ progress, playerName, onBack }: Props) {
  const [styles, setStyles] = useState(() => pickStyles(CARD_COUNT));
  const [cards, setCards] = useState<(ShareCard & { url: string })[]>([]);
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    setError('');
    drawCards(progress, playerName, styles)
      .then(drawn => {
        if (current) setCards(drawn.map(card => ({ ...card, url: URL.createObjectURL(card.file) })));
      })
      .catch(() => current && setError('A képek most nem készültek el. Lépj vissza, és próbáld újra!'));
    return () => {
      current = false;
    };
  }, [progress, playerName, styles]);

  useEffect(() => () => cards.forEach(card => URL.revokeObjectURL(card.url)), [cards]);

  const share = async () => {
    const card = cards[index];
    setMessage('');
    if (navigator.canShare?.({ files: [card.file] })) {
      try {
        await navigator.share({ files: [card.file] });
        setToast({ id: Date.now(), text: 'Sikerült! Elmentve vagy elküldve' });
        return;
      } catch (problem) {
        if ((problem as Error).name === 'AbortError') return; // a játékos meggondolta magát
      }
    }
    if (window.matchMedia('(pointer: fine)').matches) {
      const link = document.createElement('a');
      link.href = card.url;
      link.download = card.file.name;
      link.click();
      setToast({ id: Date.now(), text: 'Sikerült! Letöltve' });
    } else {
      setMessage('Tartsd nyomva a képet, és válaszd a mentést vagy a megosztást.');
    }
  };

  return (
    <div className="sheet share">
      <SheetHeader id="progress-title" title="Válassz kártyát" onBack={onBack} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {cards.length > 0 ? (
        <Carousel
          label="Megosztható kártyák"
          index={index}
          onIndex={next => {
            setIndex(next);
            setMessage('');
          }}
          slides={cards.map(card => ({
            key: card.id,
            label: card.label,
            content: <img src={card.url} alt={`${card.label} kártya`} />,
          }))}
        />
      ) : (
        !error && <p className="drawing">Készülnek a kártyák…</p>
      )}
      <p className="message" role="status">
        {message}
      </p>
      <div role="status">{toast && <Toast key={toast.id} text={toast.text} onDone={() => setToast(null)} />}</div>
      <div className="choices">
        <button type="button" className="quiet" onClick={() => setStyles(pickStyles(CARD_COUNT))}>
          Más stílus
        </button>
        <button type="button" className="primary" disabled={!cards.length} onClick={share}>
          Megosztás
        </button>
      </div>
    </div>
  );
}
