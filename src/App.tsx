import { useEffect, useMemo, useRef, useState } from 'react';
import { accountsEnabled, semanticSearch, useAccount, type OpenedLink } from './account';
import { applyMark, completedLines, isCard, loadBoard, saveBoard, toCards } from './game';
import Icon from './Icon';
import InAppNotice from './InAppNotice';
import { takeLinkKey } from './link';
import { computeProgress } from './progress';
import ProgressDialog from './ProgressDialog';
import ClickSpark, { type ClickSparkHandle } from './react-bits/ClickSpark';
import PixelSnow from './react-bits/PixelSnow';
import ShinyText from './react-bits/ShinyText';
import ResultButton from './ResultButton';
import ReturnDialog from './ReturnDialog';
import { searchItems } from './search';
import SheetHeader from './SheetHeader';
import Toast from './Toast';
import Tutorial, { tutorialSeen } from './Tutorial';

/** Aki saját linkkel érkezik, már ismeri a játékot. */
const cameByLink = location.hash.startsWith('#k=');

const SPARK_COLORS = ['#f4c55c', '#fff6e3', '#ff8f7d'];

/** Ne törjön új sorba a rövid toldalék: „TV-t”, „4-ig”. */
const keepSuffix = (text: string) => text.replace(/-(?=\p{L}{1,3}(?!\p{L}))/gu, '-\u2060');

export default function App() {
  const [board, setBoard] = useState(loadBoard);
  const [query, setQuery] = useState('');
  const [related, setRelated] = useState<{ query: string; texts: string[] }>({ query: '', texts: [] });
  const [cheer, setCheer] = useState<{ id: number; text: string; detail?: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [justSaved, setJustSaved] = useState(0);
  const [opened, setOpened] = useState<OpenedLink | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<ClickSparkHandle>(null);
  const returnRef = useRef<HTMLDialogElement>(null);
  const menuRef = useRef<HTMLDialogElement>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const progressRef = useRef<HTMLDialogElement>(null);
  const openedRef = useRef<HTMLDialogElement>(null);
  const tutorialRef = useRef<HTMLDialogElement>(null);
  const timers = useRef<number[]>([]);
  const account = useAccount(board, setBoard);

  const cards = toCards(board).map(card => ({ card, lines: completedLines(board, card) }));
  const winning = new Set(cards.flatMap(({ lines }) => lines.flat()));
  const progress = useMemo(() => computeProgress(board), [board]);
  const { bingos: bingoCount, marked: markedCount } = progress;
  const markedRef = useRef(markedCount);
  markedRef.current = markedCount;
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
    if (tutorialSeen() || cameByLink || markedRef.current) return;
    setTutorialOpen(true);
    tutorialRef.current?.showModal();
    tutorialRef.current?.focus(); // ne az első gomb legyen kiemelve
  }, []);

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

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => setJustSaved(account.uploads), [account.uploads]);

  // Saját link megnyitása, betöltéskor vagy már nyitott oldalon.
  useEffect(() => {
    if (!accountsEnabled) return;
    const open = async () => {
      const key = takeLinkKey();
      if (!key) return;
      try {
        const result = await account.openLink(key);
        if (result && markedRef.current > 0) {
          setOpened(result);
          openedRef.current?.showModal();
          return;
        }
        if (result) account.switchTo(result, false);
        setNotice('Megvan a mentésed, folytathatod!');
      } catch (problem) {
        setNotice((problem as Error).message);
      }
    };
    void open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  const takeOpened = (keepMarks: boolean) => {
    openedRef.current?.close();
    if (opened) account.switchTo(opened, keepMarks);
    setOpened(null);
  };

  const stopCheering = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setCheer(null);
  };

  const celebrate = (indexes: number[], text: string, detail?: string) => {
    stopCheering();
    setCheer({ id: Date.now(), text, detail });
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
    timers.current.push(window.setTimeout(() => setCheer(null), detail ? 3000 : 2200));
  };

  const toggle = (index: number) => {
    const next = board.map((cell, i) => (i === index ? applyMark(cell, !cell.marked && Date.now()) : cell));
    setBoard(next);
    account.recordMark(next[index]);
    if (!next[index].marked) return;
    const after = computeProgress(next);
    const badge = after.badges.find((item, i) => item.earned && !progress.badges[i].earned);
    const levelUp = after.level > progress.level;
    const detail = levelUp ? `Új szint: ${after.levelName}` : badge && `Új jelvény: ${badge.name}`;
    const card = toCards(next).find(indexes => indexes.includes(index))!;
    const fresh = completedLines(next, card).filter(line => line.includes(index));
    if (next.every(cell => cell.marked)) celebrate(card, 'Mind megvolt!', detail);
    else if (isCard(card) && card.every(i => next[i].marked)) celebrate(card, 'Tele kártya!', detail);
    else if (fresh.length) celebrate([...new Set(fresh.flat())], fresh.length > 1 ? 'Dupla bingó!' : 'Bingó!', detail);
    else if (levelUp) celebrate([index], 'Szintlépés!', after.levelName);
    else if (badge) celebrate([index], 'Új jelvény!', badge.name);
    else navigator.vibrate?.(12);
  };

  const openFromMenu = (dialog: HTMLDialogElement | null) => {
    menuRef.current?.close();
    dialog?.showModal();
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
          <button type="button" className="menu-button" aria-label="Menü" onClick={() => menuRef.current?.showModal()}>
            <Icon name="menu" />
          </button>
        </div>
      </header>

      <main>
        {!needle && markedCount === 0 && (
          <p className="start-hint">
            Bármelyik kártyán kipipálhatod, ami megtörtént. Görgess, {cards.length} kártya van!
          </p>
        )}
        {!needle && markedCount > 0 && accountsEnabled && (
          <InAppNotice getLinkKey={() => account.getLinkKey()} onFallback={() => returnRef.current?.showModal()} />
        )}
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
                  <section key={n} className={isCard(card) ? undefined : 'bonus'} aria-labelledby={`card-${n}`}>
                    <h2 id={`card-${n}`}>
                      {isCard(card) ? `${n + 1}. kártya` : 'Ráadás'}
                      {lines.length > 0 && <span>{lines.length} bingó</span>}
                    </h2>
                    <div className="grid">{card.map(renderCell)}</div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </ClickSpark>
      </main>

      <ResultButton progress={progress} onClick={() => progressRef.current?.showModal()} />

      <div role="status">
        {account.sync === 'offline' ? (
          <p className="offline">Nincs kapcsolat, később mentjük</p>
        ) : (
          justSaved > 0 && <Toast key={justSaved} place="bottom" text="Mentve" onDone={() => setJustSaved(0)} />
        )}
      </div>

      {cheer && (
        <div key={cheer.id} className="cheer" role="status">
          <div>
            <span>{cheer.text}</span>
            {cheer.detail && <small>{cheer.detail}</small>}
          </div>
        </div>
      )}

      {notice && (
        <div className="snackbar" role="status">
          {notice}
        </div>
      )}

      <Tutorial
        ref={tutorialRef}
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onFinish={() => account.startSaving()}
      />

      <dialog
        ref={menuRef}
        aria-labelledby="menu-title"
        onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
      >
        <div className="sheet">
          <SheetHeader id="menu-title" title="Menü" />
          <div className="stack">
            {accountsEnabled && (
              <button type="button" className="quiet" onClick={() => openFromMenu(returnRef.current)}>
                Nézz vissza holnap is!
              </button>
            )}
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setTutorialOpen(true);
                openFromMenu(tutorialRef.current);
              }}
            >
              Hogyan működik?
            </button>
          </div>
        </div>
      </dialog>

      <ProgressDialog ref={progressRef} progress={progress} playerName={account.name ?? ''} />

      {accountsEnabled && (
        <dialog ref={openedRef} aria-labelledby="opened-title" onClose={() => setOpened(null)}>
          <div className="sheet">
            <h2 id="opened-title">Megvan a mentésed</h2>
            <p>
              Ezen a telefonon már van {markedCount} pipa. Hozzáadjuk a megnyitott mentéshez, vagy csak a mentés
              maradjon?
            </p>
            <div className="choices">
              <button type="button" className="quiet" onClick={() => takeOpened(false)}>
                Csak a mentés
              </button>
              <button type="button" className="primary" onClick={() => takeOpened(true)}>
                Hozzáadom
              </button>
            </div>
          </div>
        </dialog>
      )}

      {accountsEnabled && <ReturnDialog ref={returnRef} account={account} path={progress.path} />}
    </>
  );
}
