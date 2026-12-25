import { useState, type Ref } from 'react';
import Icon from './Icon';
import type { Progress } from './progress';
import Radar from './Radar';
import ShareView from './ShareView';
import SheetHeader from './SheetHeader';
import SkillTree from './SkillTree';

interface Props {
  ref: Ref<HTMLDialogElement>;
  progress: Progress;
  playerName: string;
}

export default function ProgressDialog({ ref, progress, playerName }: Props) {
  const [sharing, setSharing] = useState(false);
  const [topic, setTopic] = useState<number | null>(null);

  const { badges, next, topics } = progress;

  return (
    <dialog
      ref={ref}
      className="tall"
      aria-labelledby="progress-title"
      onClose={() => {
        setSharing(false);
      }}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      {sharing ? (
        <ShareView progress={progress} playerName={playerName} onBack={() => setSharing(false)} />
      ) : (
        <div className="sheet">
          <SheetHeader id="progress-title" title={progress.levelName}>
            <button type="button" className="icon-button pulse" aria-label="Megosztás" onClick={() => setSharing(true)}>
              <Icon name="share" />
            </button>
          </SheetHeader>
          <p>
            {progress.level + 1}. szint, {progress.marked} pipa, {progress.bingos} bingó.{' '}
            {next && `Még ${next.left} pipa, és te leszel: ${next.name}.`}
          </p>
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
