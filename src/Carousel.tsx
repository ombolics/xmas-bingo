import { useRef, type ReactNode } from 'react';

interface Props {
  label: string;
  index: number;
  onIndex: (index: number) => void;
  slides: { key: string; label: string; content: ReactNode }[];
}

/** Ujjal húzható lapozó. Egérrel a pöttyök, billentyűzettel a nyilak lapoznak. */
export default function Carousel({ label, index, onIndex, slides }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const goTo = (i: number) => {
    const track = trackRef.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: i * track.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  };
  return (
    <>
      <div
        ref={trackRef}
        className="track"
        role="group"
        aria-label={label}
        tabIndex={0}
        onScroll={event => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          const next = Math.round(scrollLeft / (clientWidth || 1));
          if (next !== index && next < slides.length) onIndex(next);
        }}
        onKeyDown={event => {
          const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          event.preventDefault();
          goTo(Math.max(0, Math.min(slides.length - 1, index + step)));
        }}
      >
        {slides.map((slide, i) => (
          <div key={slide.key} className="slide" aria-hidden={i !== index}>
            {slide.content}
          </div>
        ))}
      </div>
      <div className="dots">
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            className={i === index ? 'on' : undefined}
            aria-label={slide.label}
            aria-current={i === index}
            onClick={() => goTo(i)}
          />
        ))}
      </div>
    </>
  );
}
