import { useEffect, useRef, useState } from 'react';
import { accountsEnabled, semanticSearch, useAccount } from './account';
import AccountDialog from './AccountDialog';
import { CARD_SIZE, completedLines, loadBoard, saveBoard, shuffleBoard, toCards } from './game';
import ClickSpark, { type ClickSparkHandle } from './react-bits/ClickSpark';
import PixelSnow from './react-bits/PixelSnow';
import ShinyText from './react-bits/ShinyText';
import { searchItems } from './search';

const SPARK_COLORS = ['#f4c55c', '#fff6e3', '#ff8f7d'];

/** Ne törjön új sorba a rövid toldalék: „TV-t”, „4-ig”. */
const keepSuffix = (text: string) => text.replace(/-(?=\p{L}{1,3}(?!\p{L}))/gu, '-\u2060');

export default function App() {
  const [board, setBoard] = useState(loadBoard);
  const [query, setQuery] = useState('');
  const [related, setRelated] = useState<{ query: string; texts: string[] }>({ query: '', texts: [] });
  const [cheer, setCheer] = useState<{ id: number; text: string } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<ClickSparkHandle>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const accountRef = useRef<HTMLDialogElement>(null);
  const timers = useRef<number[]>([]);
  const account = useAccount(board, setBoard);

  const cards = toCards(board).map(card => ({ card, lines: completedLines(board, card) }));
  const winning = new Set(cards.flatMap(({ lines }) => lines.flat()));
  const bingoCount = cards.reduce((sum, { lines }) => sum + lines.length, 0);
  const markedCount = board.filter(cell => cell.marked).length;
  const needle = query.trim();
  const hits = needle
    ? searchItems(
        needle,
        board.map(cell => cell.text),
      )
    : [];
  // A jelentés szerinti találatok külön blokkba kerülnek, így nem ugrál a lista, amikor megérkeznek.
  const relatedHits =
    related.query === needle
      ? related.texts.map(text => board.findIndex(cell => cell.text === text)).filter(i => i >= 0 && !hits.includes(i))
      : [];

  useEffect(() => saveBoard(board), [board]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (needle.length < 3) return;
    let current = true;
    const timer = window.setTimeout(async () => {
      const texts = await semanticSearch(needle);
      if (current) setRelated({ query: needle, texts });
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [needle]);

  const stopCheering = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setCheer(null);
  };

  const celebrate = (indexes: number[], text: string) => {
    stopCheering();
    setCheer({ id: Date.now(), text });
    navigator.vibrate?.([40, 60, 40, 60, 120]);
    indexes.forEach((index, step) => {
      timers.current.push(
        window.setTimeout(
          () => {
            const root = boardRef.current;
            const cell = root?.querySelector(`[data-index="${index}"]`)?.getBoundingClientRect();
            if (!root || !cell) return;
            const origin = root.getBoundingClientRect();
            sparkRef.current?.spark(cell.left - origin.left + cell.width / 2, cell.top - origin.top + cell.height / 2);
          },
          120 + step * 110,
        ),
      );
    });
    timers.current.push(window.setTimeout(() => setCheer(null), 2200));
  };

  const toggle = (index: number) => {
    const next = board.map((cell, i) => (i === index ? { ...cell, marked: !cell.marked } : cell));
    setBoard(next);
    account.recordMark(next[index].text, next[index].marked);
    if (!next[index].marked) return;
    const card = toCards(next).find(indexes => indexes.includes(index))!;
    const fresh = completedLines(next, card).filter(line => line.includes(index));
    if (next.every(cell => cell.marked)) celebrate(card, 'Mind megvolt!');
    else if (card.length === CARD_SIZE && card.every(i => next[i].marked)) celebrate(card, 'Tele kártya!');
    else if (fresh.length) celebrate([...new Set(fresh.flat())], fresh.length > 1 ? 'Dupla bingó!' : 'Bingó!');
    else navigator.vibrate?.(12);
  };

  const reshuffle = () => {
    dialogRef.current?.close();
    stopCheering();
    setBoard(shuffleBoard());
    account.recordShuffle();
    window.scrollTo({ top: 0 });
  };

  const renderCell = (i: number) => (
    <button
      key={board[i].text}
      type="button"
      data-index={i}
      className={winning.has(i) ? 'cell won' : 'cell'}
      aria-pressed={board[i].marked}
      onClick={() => toggle(i)}
    >
      <svg className="tick" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 13l5 5L19 7" pathLength="1" />
      </svg>
      <span className="label">{keepSuffix(board[i].text)}</span>
    </button>
  );

  return (
    <>
      <PixelSnow
        className="snow"
        aria-hidden="true"
        variant="round"
        color="#fff1e0"
        density={0.4}
        speed={0.6}
        pixelSize={2}
        opacity={0.6}
        mouseInteraction={false}
        dpr={1}
      />

      <header className="top">
        <div className="bar">
          <h1>
            <ShinyText text="Nagy karácsonyi bingó" color="#fff6e3" shineColor="#f4c55c" speed={2.4} delay={5} />
          </h1>
          <p className="status" aria-live="polite">
            {bingoCount > 0 && <strong>{bingoCount} bingó</strong>}
            <span>
              {markedCount}/{board.length}
            </span>
          </p>
        </div>
        <div className="tools">
          <div className="search">
            <input
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Keresés a mezők között"
              placeholder="Mi történt? Keress rá!"
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                window.scrollTo({ top: 0 });
              }}
              onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()}
            />
            {query && (
              <button type="button" aria-label="Keresés törlése" onClick={() => setQuery('')}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>
          {accountsEnabled && (
            <button
              type="button"
              className={account.sync === 'offline' && account.name ? 'account unsaved' : 'account'}
              aria-label={account.name ? `Játékos: ${account.name}` : undefined}
              onClick={() => accountRef.current?.showModal()}
            >
              {account.name ?? 'Belépés'}
            </button>
          )}
        </div>
      </header>

      <main>
        <ClickSpark
          ref={sparkRef}
          sparkColor={SPARK_COLORS}
          shape="star"
          sparkSize={16}
          sparkRadius={46}
          sparkCount={9}
          duration={600}
          randomness={0.5}
        >
          <div ref={boardRef}>
            {needle ? (
              <>
                {hits.length > 0 && <div className="grid">{hits.map(renderCell)}</div>}
                {relatedHits.length > 0 && (
                  <section className="related" aria-labelledby="related">
                    <h2 id="related">Hasonló mezők</h2>
                    <div className="grid">{relatedHits.map(renderCell)}</div>
                  </section>
                )}
                {!hits.length && !relatedHits.length && (
                  <p className="empty">Ilyen mezőt nem találtam. Próbáld más szóval!</p>
                )}
              </>
            ) : (
              <div className="cards">
                {cards.map(({ card, lines }, n) => (
                  <section
                    key={n}
                    className={card.length === CARD_SIZE ? undefined : 'bonus'}
                    aria-labelledby={`card-${n}`}
                  >
                    <h2 id={`card-${n}`}>
                      {card.length === CARD_SIZE ? `${n + 1}. kártya` : 'Ráadás'}
                      {lines.length > 0 && <span>{lines.length} bingó</span>}
                    </h2>
                    <div className="grid">{card.map(renderCell)}</div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </ClickSpark>

        {!needle && (
          <footer>
            <p>Egy kártyán egy teljes sor vagy oszlop: bingó.</p>
            <button
              type="button"
              className="ghost"
              onClick={() => (markedCount ? dialogRef.current?.showModal() : reshuffle())}
            >
              Újrakeverés
            </button>
          </footer>
        )}
      </main>

      {cheer && (
        <div key={cheer.id} className="cheer" role="status">
          <span>{cheer.text}</span>
        </div>
      )}

      {accountsEnabled && <AccountDialog ref={accountRef} account={account} markedCount={markedCount} />}

      <dialog
        ref={dialogRef}
        aria-labelledby="confirm-title"
        onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <div className="sheet">
          <h2 id="confirm-title">Újrakeverjük?</h2>
          <p>Minden pipád törlődik, és a mezők új helyre kerülnek.</p>
          <div className="choices">
            <button type="button" className="quiet" onClick={() => dialogRef.current?.close()}>
              Mégse
            </button>
            <button type="button" className="primary" onClick={reshuffle}>
              Újrakeverés
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
