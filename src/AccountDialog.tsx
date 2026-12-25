import { useEffect, useState, type FormEvent, type Ref } from 'react';
import type { SyncState, useAccount } from './account';
import { saveLink } from './link';

const SYNC_TEXT: Record<SyncState, string> = {
  saved: 'Minden pipád el van mentve, nincs vele teendőd.',
  saving: 'Mentés folyamatban…',
  offline: 'Most nincs kapcsolat. A pipáid a telefonon megvannak, és később felmennek.',
};

interface Props {
  ref: Ref<HTMLDialogElement>;
  account: ReturnType<typeof useAccount>;
  markedCount: number;
}

type View = 'main' | 'link' | 'name' | 'new';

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

export default function AccountDialog({ ref, account, markedCount }: Props) {
  const [view, setView] = useState<View>('main');
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [keepMarks, setKeepMarks] = useState(true);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const show = (next: View) => {
    setView(next);
    setError('');
    setCopied('');
  };

  const attempt = async (action: () => Promise<boolean | void>) => {
    setBusy(true);
    setError('');
    try {
      return (await action()) !== false;
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const send = async (title: string, url: string) => {
    if (navigator.share) {
      // A megosztás megszakítása nem hiba.
      await navigator.share({ title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      setError('Nem sikerült másolni. Tartsd nyomva a linket, és másold ki.');
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await attempt(async () => {
      if (view === 'new') await account.claimName(name, pin);
      else if (!(await account.signIn(name, pin, keepMarks && markedCount > 0))) return show('new');
      setPin('');
      show('main');
    });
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
      aria-labelledby="account-title"
      onClose={() => {
        setPin('');
        show('main');
      }}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      {view === 'main' && (
        <div className="sheet">
          <h2 id="account-title">{account.name ? `Szia, ${account.name}!` : 'Mentésem'}</h2>
          <p>
            {account.isSaved || account.sync === 'offline'
              ? SYNC_TEXT[account.sync]
              : 'Az első pipánál magától elindul a mentés, nincs vele teendőd.'}
          </p>
          {errorText}
          <div className="stack">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() =>
                attempt(async () => {
                  setLink(saveLink(await account.getLinkKey()));
                  show('link');
                })
              }
            >
              Folytatás másik telefonon
            </button>
            {!account.name && (
              <button type="button" className="quiet" onClick={() => show('name')}>
                Név és kód
              </button>
            )}
            <button
              type="button"
              className="quiet"
              onClick={() => send('Nagy karácsonyi bingó', location.origin + location.pathname)}
            >
              {copied ? 'Link kimásolva' : 'Játék megosztása másokkal'}
            </button>
            {account.name && (
              <button type="button" className="quiet" disabled={busy} onClick={() => attempt(() => account.signOut())}>
                Kilépés
              </button>
            )}
            <button type="button" className="plain" onClick={event => event.currentTarget.closest('dialog')?.close()}>
              Bezárás
            </button>
          </div>
        </div>
      )}

      {view === 'link' && (
        <div className="sheet">
          <h2 id="account-title">A saját linked</h2>
          <p>
            Küldd el magadnak, vagy olvasd be a másik telefonnal. Csak magadnak küldd: aki megnyitja, a te bingódat
            pipálhatja.
          </p>
          <QrCode text={link} />
          <p className="link">{link}</p>
          {errorText}
          <div className="choices">
            <button type="button" className="quiet" onClick={() => show('main')}>
              Vissza
            </button>
            <button type="button" className="primary" onClick={() => send('A bingóm mentése', link)}>
              {copied ? 'Kimásolva' : 'Küldés'}
            </button>
          </div>
        </div>
      )}

      {(view === 'name' || view === 'new') && (
        <form className="sheet" onSubmit={submit}>
          <h2 id="account-title">{view === 'new' ? 'Új név lesz?' : 'Név és kód'}</h2>
          <p>
            {view === 'new'
              ? `Még nincs „${name.trim()}” nevű játékos. Ha létrehozod, jegyezd meg a kódot, mert nem tudjuk visszaállítani.`
              : 'Ha már van neved, itt lépsz be. Ha még nincs, most adhatsz egyet a mentésednek.'}
          </p>
          {view === 'name' && (
            <>
              <label className="field">
                Név
                <input
                  required
                  maxLength={30}
                  autoComplete="username"
                  autoCapitalize="words"
                  value={name}
                  onChange={event => setName(event.target.value)}
                />
              </label>
              <label className="field">
                4 jegyű kód
                <input
                  required
                  className="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  title="4 számjegy"
                  maxLength={4}
                  autoComplete="current-password"
                  value={pin}
                  onChange={event => setPin(event.target.value.replace(/\D/g, ''))}
                />
              </label>
              {markedCount > 0 && (
                <label className="check">
                  <input type="checkbox" checked={keepMarks} onChange={event => setKeepMarks(event.target.checked)} />
                  Ha már van ilyen nevű mentésem, a mostani {markedCount} pipa is kerüljön bele
                </label>
              )}
            </>
          )}
          {errorText}
          <div className="choices">
            <button type="button" className="quiet" onClick={() => show(view === 'new' ? 'name' : 'main')}>
              Vissza
            </button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Egy pillanat…' : view === 'new' ? 'Létrehozom' : 'Tovább'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
