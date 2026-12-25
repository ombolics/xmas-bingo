import { useState } from 'react';
import Icon from './Icon';
import { saveLink } from './link';

const STORAGE_KEY = 'xmas-bingo:in-app';
const agent = navigator.userAgent;

/** A Messenger, a Facebook és az Instagram beépített böngészője külön tárolja a mentést. */
const isInApp = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram/i.test(agent);

const dismissed = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
};

interface Props {
  getLinkKey: () => Promise<string>;
  /** Ha a böngésző nem nyílt meg, kézzel is átvihető a link. */
  onFallback: () => void;
}

export default function InAppNotice({ getLinkKey, onFallback }: Props) {
  const [visible, setVisible] = useState(isInApp && !dismissed());
  const [busy, setBusy] = useState(false);
  if (!visible) return null;

  const openBrowser = async () => {
    setBusy(true);
    try {
      const url = saveLink(await getLinkKey());
      const bare = url.replace(/^https?:\/\//, '');
      location.href = /Android/i.test(agent)
        ? `intent://${bare}#Intent;scheme=https;action=android.intent.action.VIEW;end`
        : `x-safari-https://${bare}`;
      window.setTimeout(() => !document.hidden && onFallback(), 1500);
    } catch {
      onFallback();
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="in-app">
      <p>
        <strong>Üzenetből nyitottad meg.</strong> Holnap is ugyanonnan nyisd meg a linket, vagy vidd át a játékot a
        böngésződbe, így biztosan megtalálod a pipáidat.
      </p>
      <button
        type="button"
        className="icon-button"
        aria-label="Elrejtés"
        onClick={() => {
          setVisible(false);
          try {
            localStorage.setItem(STORAGE_KEY, '1');
          } catch {
            // Legfeljebb legközelebb is megjelenik.
          }
        }}
      >
        <Icon name="close" />
      </button>
      <button type="button" className="wide" disabled={busy} onClick={openBrowser}>
        Átviszem a böngészőbe
      </button>
    </aside>
  );
}
