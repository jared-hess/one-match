import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { PushNotifications } from '@capacitor/push-notifications';
import {
  androidPush,
  disablePush,
  enablePush,
  notificationRoute,
  onTokenRotation,
  pushChanged,
  pushChoice
} from './androidPush';

export function useAndroidNotifications(user?: string, operator = false) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!androidPush || !user) return;
    let active = true;
    const failed = () => {
      if (active) window.dispatchEvent(new Event('notification-registration-error'));
    };
    const listeners = [
      PushNotifications.addListener('registration', ({ value }) => {
        if (active) void onTokenRotation(user, value).catch(failed);
      }),
      PushNotifications.addListener('registrationError', failed),
      PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const route = notificationRoute(notification.data ?? {}, user, operator);
        if (active && route) void navigate(route);
      })
    ];
    async function resume() {
      if (!active || document.hidden || localStorage.getItem(pushChoice(user!)) !== 'on') return;
      if (!(await enablePush(user!, false)) && active) {
        await disablePush(user!);
        localStorage.setItem(pushChoice(user!), 'off');
        window.dispatchEvent(new Event(pushChanged));
      }
    }
    const retry = () => {
      void resume().catch(failed);
    };
    void Promise.all(listeners).then(retry).catch(failed);
    document.addEventListener('visibilitychange', retry);
    window.addEventListener('online', retry);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', retry);
      window.removeEventListener('online', retry);
      for (const listener of listeners)
        void listener.then((handle) => handle.remove()).catch(() => {});
    };
  }, [user, operator, navigate]);
}
