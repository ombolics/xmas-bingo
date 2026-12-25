import { useEffect, useState, type Ref } from 'react';
import Path from './Path';
import type { Progress } from './progress';
import Radar from './Radar';
import { drawResult } from './shareImage';

interface Props {
  ref: Ref<HTMLDialogElement>;
  progress: Progress;
  playerName: string;
}

const FILE_NAME = 'karacsonyi-bingo.png';

export default function ProgressDialog({ ref, progress, playerName }: Props) {
  const [image, setImage] = useState<{ url: string; file: File } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => () => void (image && URL.revokeObjectURL(image.url)), [image]);

  const create = async () => {
    setError('');
    try {
      const file = new File([await drawResult(progress, playerName)], FILE_NAME, { type: 'image/png' });
      setImage({ url: URL.createObjectURL(file), file });
    } catch {
      setError('A kép most nem készült el. Próbáld újra!');
    }
  };

  const canShare = image !== null && !!navigator.canShare?.({ files: [image.file] });
  const { badges, next, topics, path } = progress;
  const [topic, setTopic] = useState<number | null>(null);
  const untimed = progress.marked - path.length;

  return (
    <dialog
      ref={ref}
      className="tall"
      aria-labelledby="progress-title"
      onClose={() => setImage(null)}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      <div className="sheet">
        {image ? (
          <>
            <h2 id="progress-title">Kész a képed</h2>
            <img className="preview" src={image.url} alt="Az eredményed képként" />
            <p>Ha a letöltés nem indul, tartsd nyomva a képet, és mentsd el.</p>
            <div className="choices">
              <a className="quiet" href={image.url} download={FILE_NAME}>
                Letöltés
              </a>
              {canShare ? (
                <button
                  type="button"
                  className="primary"
                  // A megosztás megszakítása nem hiba.
                  onClick={() => void navigator.share({ files: [image.file] }).catch(() => {})}
                >
                  Megosztás
                </button>
              ) : (
                <button type="button" className="primary" onClick={() => setImage(null)}>
                  Vissza
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <h2 id="progress-title">{progress.levelName}</h2>
            <p>
              {progress.level + 1}. szint, {progress.marked} pipa, {progress.bingos} bingó.{' '}
              {next && `Még ${next.left} pipa, és te leszel: ${next.name}.`}
            </p>
            <div className="choices sticky">
              <button type="button" className="quiet" onClick={event => event.currentTarget.closest('dialog')?.close()}>
                Bezárás
              </button>
              <button type="button" className="primary" onClick={create}>
                Kép készítése
              </button>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <Radar topics={topics} selected={topic} onSelect={setTopic} />
            <Path path={path} untimed={untimed} highlight={topic} />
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
          </>
        )}
      </div>
    </dialog>
  );
}
