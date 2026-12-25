import { useEffect, useState, type Ref } from 'react';
import Icon from './Icon';
import type { Progress } from './progress';
import Radar from './Radar';
import { drawResult } from './shareImage';
import SheetHeader from './SheetHeader';
import SkillTree from './SkillTree';

interface Props {
  ref: Ref<HTMLDialogElement>;
  open: boolean;
  onClose: () => void;
  progress: Progress;
  playerName: string;
}

const FILE_NAME = 'karacsonyi-bingo.png';

export default function ProgressDialog({ ref, open, onClose, progress, playerName }: Props) {
  const [image, setImage] = useState<{ url: string; file: File } | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [topic, setTopic] = useState<number | null>(null);

  // A kép már nyitáskor elkészül: a megosztás ablakot csak közvetlenül a koppintás után engedi a böngésző.
  useEffect(() => {
    if (!open) return;
    let current = true;
    let url = '';
    setError('');
    drawResult(progress, playerName)
      .then(blob => {
        if (!current) return;
        url = URL.createObjectURL(blob);
        setImage({ url, file: new File([blob], FILE_NAME, { type: 'image/png' }) });
      })
      .catch(() => current && setError('A kép most nem készült el. Zárd be, és próbáld újra!'));
    return () => {
      current = false;
      setImage(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, progress, playerName]);

  const share = async () => {
    if (!image) return;
    if (navigator.canShare?.({ files: [image.file] })) {
      try {
        await navigator.share({ files: [image.file] });
        return;
      } catch (problem) {
        if ((problem as Error).name === 'AbortError') return; // a játékos meggondolta magát
      }
    }
    setPreview(true);
  };

  const { badges, next, topics } = progress;
  const hasMouse = window.matchMedia('(pointer: fine)').matches;

  return (
    <dialog
      ref={ref}
      className="tall"
      aria-labelledby="progress-title"
      onClose={() => {
        setPreview(false);
        onClose();
      }}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      {preview && image ? (
        <div className="sheet">
          <SheetHeader id="progress-title" title="Kész a képed" onBack={() => setPreview(false)} />
          <img className="preview" src={image.url} alt="Az eredményed képként" />
          {hasMouse ? (
            <a className="wide" href={image.url} download={FILE_NAME}>
              Kép mentése
            </a>
          ) : (
            <p>Tartsd nyomva a képet, és válaszd a mentést vagy a megosztást.</p>
          )}
        </div>
      ) : (
        <div className="sheet">
          <SheetHeader id="progress-title" title={progress.levelName}>
            <button type="button" className="icon-button" aria-label="Megosztás" disabled={!image} onClick={share}>
              <Icon name="share" />
            </button>
          </SheetHeader>
          <p>
            {progress.level + 1}. szint, {progress.marked} pipa, {progress.bingos} bingó.{' '}
            {next && `Még ${next.left} pipa, és te leszel: ${next.name}.`}
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <Radar topics={topics} selected={topic} onSelect={setTopic} />
          <SkillTree progress={progress} highlight={topic} />
          <h3>
            Jelvények ({badges.filter(badge => badge.earned).length}/{badges.length})
          </h3>
          <ul className="badges">
            {badges.map(badge => (
              <li key={badge.id} className={badge.earned ? 'earned' : undefined}>
                <strong>
                  {badge.earned && <span aria-label="Megvan:">★ </span>}
                  {badge.name}
                </strong>
                {badge.hint}
              </li>
            ))}
          </ul>
        </div>
      )}
    </dialog>
  );
}
