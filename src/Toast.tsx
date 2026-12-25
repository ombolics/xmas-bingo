import { useEffect, useRef } from 'react';

interface Props {
  text: string;
  onDone: () => void;
  /** Alul a gyakori, kis jelzés; felül a nagyobb. */
  place?: 'top' | 'bottom';
}

/** Beúszó, majd elhalványuló jelzés. Új üzenethez új `key` kell. */
export default function Toast({ text, onDone, place = 'top' }: Props) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const timer = window.setTimeout(() => done.current(), 2600);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className={`toast ${place}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="11" />
        <path d="M7 12.500l3.500 3.500L17 9" pathLength="1" />
      </svg>
      {text}
    </div>
  );
}
