import type { Progress } from './progress';
import Icon from './Icon';
import StarBorder from './react-bits/StarBorder';

/** Lebegő gomb a képernyő alján; innen mindig elérhető az eredmény. */
export default function ResultButton({ progress, onClick }: { progress: Progress; onClick: () => void }) {
  return (
    <div className="dock">
      <StarBorder
        className="level"
        onClick={onClick}
        color="#ffffff"
        trailColor="#fff1c4"
        backgroundColor="#f4c55c"
        textColor="#3a1219"
        borderColor="#ffdf94"
        radius={22}
        thickness={3}
        duration={5}
        trailLength={0.35}
        stars={2}
        glow={1}
        sparkle
      >
        <span className="ring" aria-hidden="true">
          <svg viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="19" pathLength="1" />
            <circle className="done" cx="22" cy="22" r="19" pathLength="1" strokeDasharray={`${progress.ratio} 2`} />
          </svg>
          {progress.marked}
        </span>
        <span className="level-text">
          <strong>Eredményem</strong>
          <span>{progress.levelName}</span>
        </span>
        <Icon name="next" />
      </StarBorder>
    </div>
  );
}
