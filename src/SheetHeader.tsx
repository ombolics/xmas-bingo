import type { ReactNode } from 'react';
import Icon from './Icon';

interface Props {
  id: string;
  title: string;
  onBack?: () => void;
  /** További ikongombok a bezárás elé. */
  children?: ReactNode;
}

/** Az ablakok fejléce: görgetéskor is fent marad, így az X mindig elérhető. */
export default function SheetHeader({ id, title, onBack, children }: Props) {
  return (
    <div className="sheet-header">
      {onBack && (
        <button type="button" className="icon-button" aria-label="Vissza" onClick={onBack}>
          <Icon name="back" />
        </button>
      )}
      <h2 id={id}>{title}</h2>
      {children}
      <button
        type="button"
        className="icon-button"
        aria-label="Bezárás"
        onClick={event => event.currentTarget.closest('dialog')?.close()}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
