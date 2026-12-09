import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { getSupabase } from './supabase';

export const androidPush = Capacitor.getPlatform() === 'android' && __ANDROID_PUSH_CONFIGURED__;
const installationKey = 'notifications.installation';
let owner: string | undefined;
let registration: Promise<void> | undefined;
let writes: Promise<void> = Promise.resolve();
function serialize(task: () => Promise<void>) {
  const result = writes.then(task);
  writes = result.catch(() => {});
  return result;
}
async function bind(user: string, installation: string, token: string | null) {
  const backend = getSupabase();
  if (!backend.available) throw new Error('Connection unavailable');
  const { error } = await backend.client.rpc('set_push_device', {
    p_user: user,
    p_installation: installation,
    p_token: token
  });
  if (error) throw error;
}

export async function enablePush(user: string, ask: boolean) {
  const permission = ask
    ? await PushNotifications.requestPermissions()
    : await PushNotifications.checkPermissions();
  if (permission.receive !== 'granted') return false;
  owner = user;
  let installation = localStorage.getItem(installationKey);
  if (!installation) {
    installation = crypto.randomUUID();
    localStorage.setItem(installationKey, installation);
  }
  await PushNotifications.createChannel({
    id: 'dating_updates',
    name: 'Messages and matches',
    importance: 4,
    visibility: 0
  });
  // register() resolves before Android supplies the token. Confirm the server binding
  // before telling the member notifications are enabled.
  registration ??= registerAndBind(user).finally(() => {
    registration = undefined;
  });
  await registration;
  return true;
}

async function registerAndBind(user: string) {
  let success!: () => void;
  let fail!: (error: Error) => void;
  const bound = new Promise<void>((resolve, reject) => {
    success = resolve;
    fail = reject;
  });
  const listeners = await Promise.all([
    PushNotifications.addListener('registration', ({ value }) => {
      void updatePushToken(user, value).then(success, fail);
    }),
    PushNotifications.addListener('registrationError', () => fail(new Error('Registration failed')))
  ]);
  const timeout = window.setTimeout(() => fail(new Error('Registration timed out')), 15000);
  try {
    await Promise.all([bound, PushNotifications.register()]);
  } finally {
    window.clearTimeout(timeout);
    await Promise.all(listeners.map((h) => h.remove()));
  }
}

export function onTokenRotation(user: string, token: string) {
  if (!registration && localStorage.getItem(pushChoice(user)) === 'on')
    return updatePushToken(user, token);
  return Promise.resolve();
}
export const pushChoice = (user: string) => 'notifications.enabled.' + user;
export const pushChanged = 'notification-setting-change';

export function updatePushToken(user: string, token: string) {
  return serialize(async () => {
    const installation = localStorage.getItem(installationKey);
    if (owner === user && installation) await bind(user, installation, token);
  });
}

export async function disablePush(user: string) {
  if (!androidPush) return;
  owner = undefined;
  const installation = localStorage.getItem(installationKey);
  if (installation) await serialize(() => bind(user, installation, null));
  await PushNotifications.removeAllDeliveredNotifications();
  if (installation) await PushNotifications.unregister();
}

export function notificationRoute(data: Record<string, unknown>, user: string, operator: boolean) {
  if (
    data.recipient !== user ||
    typeof data.conversation !== 'string' ||
    !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(data.conversation)
  )
    return null;
  return operator ? '/operator/messages/' + data.conversation : '/messages';
}
