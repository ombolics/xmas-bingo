import { useState, type FormEvent, type Ref } from 'react';
import type { SyncState, useAccount } from './account';

const SYNC_TEXT: Record<SyncState, string> = {
  saved: 'Minden pipád el van mentve.',
  saving: 'Mentés folyamatban…',
  offline: 'Most nincs kapcsolat. A pipáid a telefonon megvannak, és később felmennek.',
};

interface Props {
  ref: Ref<HTMLDialogElement>;
  account: ReturnType<typeof useAccount>;
  markedCount: number;
}

export default function AccountDialog({ ref, account, markedCount }: Props) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [keepMarks, setKeepMarks] = useState(true);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setPin('');
    setIsNew(false);
    setError('');
  };

  const attempt = async (action: () => Promise<boolean>) => {
    setBusy(true);
    setError('');
    try {
      return await action();
    } catch (problem) {
      setError((problem as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dialog = event.currentTarget.closest('dialog');
    const done = await attempt(async () => {
      if (isNew) {
        await account.register(name, pin);
        return true;
      }
      const found = await account.signIn(name, pin, keepMarks && markedCount > 0);
      setIsNew(!found);
      return found;
    });
    if (done) dialog?.close();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="account-title"
      onClose={reset}
      onClick={event => event.target === event.currentTarget && event.currentTarget.close()}
    >
      {account.name ? (
        <div className="sheet">
          <h2 id="account-title">Szia, {account.name}!</h2>
          <p>{SYNC_TEXT[account.sync]} Másik telefonon ugyanezzel a névvel és kóddal folytathatod.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="choices">
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={async event => {
                const dialog = event.currentTarget.closest('dialog');
                const done = await attempt(async () => {
                  await account.signOut();
                  return true;
                });
                if (done) dialog?.close();
              }}
            >
              Kilépés
            </button>
            <button type="button" className="primary" onClick={event => event.currentTarget.closest('dialog')?.close()}>
              Játék tovább
            </button>
          </div>
        </div>
      ) : (
        <form className="sheet" onSubmit={submit}>
          <h2 id="account-title">{isNew ? 'Új játékos leszel?' : 'Mentsd el a bingódat'}</h2>
          <p>
            {isNew
              ? `Még nincs „${name.trim()}” nevű játékos. Ha létrehozod, jegyezd meg a kódot, mert nem tudjuk visszaállítani.`
              : 'Adj meg egy nevet és egy 4 jegyű kódot. Ezekkel holnap vagy másik telefonon is folytathatod.'}
          </p>
          {!isNew && (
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
                  Ha már van mentésem, a mostani {markedCount} pipa is kerüljön bele
                </label>
              )}
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="choices">
            <button
              type="button"
              className="quiet"
              onClick={event => (isNew ? reset() : event.currentTarget.closest('dialog')?.close())}
            >
              {isNew ? 'Vissza' : 'Mégse'}
            </button>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Egy pillanat…' : isNew ? 'Létrehozom' : 'Tovább'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
