import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { androidPush, disablePush, enablePush, pushChanged, pushChoice } from '../lib/androidPush';

export function NotificationSettings({ invitation = false }: { invitation?: boolean }) {
  const user = useOutletContext<string>();
  const [choice, setChoice] = useState(() => localStorage.getItem(pushChoice(user)));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    const read = () => setChoice(localStorage.getItem(pushChoice(user)));
    const failed = () =>
      setStatus('Couldn’t connect notifications. Check your connection and try again.');
    window.addEventListener(pushChanged, read);
    window.addEventListener('notification-registration-error', failed);
    return () => {
      window.removeEventListener(pushChanged, read);
      window.removeEventListener('notification-registration-error', failed);
    };
  }, [user]);
  if (!androidPush || !user || (invitation && choice && !status)) return null;
  async function change() {
    setBusy(true);
    setStatus('');
    try {
      let next = 'off';
      if (choice === 'on') await disablePush(user);
      else if (await enablePush(user, true)) next = 'on';
      else setStatus('Allow notifications in Android settings to receive alerts.');
      localStorage.setItem(pushChoice(user), next);
      window.dispatchEvent(new Event(pushChanged));
    } catch {
      setStatus('Couldn’t update notifications. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mb-4 rounded-2xl border border-blush-100 bg-white p-4">
      <h2 className="font-bold text-merlot-900">Message and match notifications</h2>
      <button className="min-h-11 font-semibold text-blush-600" disabled={busy} onClick={change}>
        {choice === 'on' ? 'Turn off notifications' : 'Turn on notifications'}
      </button>
      {invitation && (
        <button
          className="ml-4 min-h-11"
          disabled={busy}
          onClick={() => {
            localStorage.setItem(pushChoice(user), 'off');
            window.dispatchEvent(new Event(pushChanged));
          }}
        >
          Not now
        </button>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
