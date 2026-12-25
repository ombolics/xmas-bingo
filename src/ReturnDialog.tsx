import { useEffect, useState, type Ref } from 'react';
import type { SyncState, useAccount } from './account';
import { saveLink } from './link';
import { computeDays, type Step } from './progress';
import SheetHeader from './SheetHeader';

const SYNC_TEXT: Record<SyncState, string> = {
  saved: 'A pipáid el vannak mentve.',
  saving: 'Mentés folyamatban…',
  offline: 'Most nincs kapcsolat. A pipáid a telefonon megvannak, és később felmennek.',
};

function QrCode({ text }: { text: string }) {
  const [qr, setQr] = useState<{ size: number; path: string } | null>(null);
  useEffect(() => {
    let current = true;
    void import('qrcode-generator').then(({ default: qrcode }) => {
      const code = qrcode(0, 'M');
      code.addData(text);
      code.make();
      const size = code.getModuleCount();
      let path = '';
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
      if (current) setQr({ size, path });
    });
    return () => {
      current = false;
    };
  }, [text]);
  return (
    <svg
      className="qr"
      viewBox={qr ? `-4 -4 ${qr.size + 8} ${qr.size + 8}` : '0 0 1 1'}
      role="img"
      aria-label="QR-kód a saját linkedhez"
    >
      {qr && <path d={qr.path} />}
    </svg>
  );
}

interface Props {
  ref: Ref<HTMLDialogElement>;
  account: ReturnType<typeof useAccount>;
  path: Step[];
}

/** Visszahívó: napi haladás, és a saját link, amellyel bárhonnan folytatható a játék. */
export default function ReturnDialog({ ref, account, path }: Props) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const days = computeDays(path);
  const most = Math.max(...days.map(day => day.count));

  const reset = () => {
    setLink('');
    setCopied(false);
    setError('');
  };

  const requestLink = async (request: () => Promise<string>) => {
    setBusy(true);
    setError('');
    try {
      setLink(saveLink(await request()));
      setCopied(false);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (navigator.share) {
      // A megosztás megszakítása nem hiba.
      await navigator.share({ title: 'A karácsonyi bingóm', url: link }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError('Nem sikerült másolni. Tartsd nyomva a linket, és másold ki.');
    }
  };

  const errorText = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );

  return (
    <dialog
      ref={ref}
      className="tall"
      aria-labelledby="return-title"
      onClose={reset}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      {link ? (
        <div className="sheet">
          <SheetHeader id="return-title" title="A saját linked" onBack={reset} />
          <p>
            Küldd el magadnak, és bármikor, bármelyik telefonon innen folytathatod. Másnak ne add oda: aki megnyitja, a
            te bingódat pipálhatja.
          </p>
          <QrCode text={link} />
          <p className="link">{link}</p>
          {errorText}
          <button type="button" className="wide" onClick={send}>
            {copied ? 'Kimásolva' : 'Küldés magamnak'}
          </button>
          <button
            type="button"
            className="plain"
            disabled={busy}
            onClick={() => requestLink(() => account.resetLink())}
          >
            Rossz kézbe került? Kérek új linket
          </button>
          <p className="note">
            Az új link után a régi nem működik, és a többi eszközön újra meg kell nyitnod a játékot.
          </p>
        </div>
      ) : (
        <div className="sheet">
          <SheetHeader id="return-title" title="Nézz vissza holnap is!" />
          <p>A család több napon át aprítja egymást. Kövesd a haladásodat minden nap!</p>
          {days.length > 0 && (
            <ul className="days" aria-label="Pipák naponta">
              {days.map(day => (
                <li key={day.label}>
                  <span>{day.label}</span>
                  <span className="day-bar" aria-hidden="true">
                    <span style={{ width: `${(day.count / most) * 100}%` }} />
                  </span>
                  <strong>{day.count} pipa</strong>
                </li>
              ))}
            </ul>
          )}
          <p>
            {account.isSaved || account.sync === 'offline'
              ? SYNC_TEXT[account.sync]
              : 'Az első pipádnál magától elindul a mentés.'}{' '}
            Ezen a telefonon elég újra megnyitnod az oldalt. A saját linkeddel máshonnan is visszatalálsz.
          </p>
          {errorText}
          <button
            type="button"
            className="wide"
            disabled={busy}
            onClick={() => requestLink(() => account.getLinkKey())}
          >
            {busy ? 'Egy pillanat…' : 'Kérem a saját linkem'}
          </button>
        </div>
      )}
    </dialog>
  );
}
