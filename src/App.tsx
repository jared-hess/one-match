import { RouterProvider } from 'react-router-dom';
import { useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ANDROID_AUTH_CALLBACK, handleAuthCallback } from './lib/auth';
import { getSupabase } from './lib/supabase';
import { createAppRouter } from './router';

const router = createAppRouter();
let lastAndroidCode: string | null = null;

async function handleAndroidUrl(url: string) {
  if (!URL.canParse(url)) return;
  const callback = new URL(url);
  if (`${callback.protocol}//${callback.host}${callback.pathname}` !== ANDROID_AUTH_CALLBACK)
    return;

  const code = callback.searchParams.get('code');
  if (code && code === lastAndroidCode) return;
  lastAndroidCode = code;

  const supabase = getSupabase();
  try {
    if (!code || !supabase.available) throw new Error('No sign-in code was received.');
    const { error } = await supabase.client.auth.exchangeCodeForSession(code);
    if (error) throw error;
    await router.navigate(await handleAuthCallback(), { replace: true });
  } catch {
    await router.navigate('/settings', { replace: true });
  }
}

function App() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let mounted = true;
    const listener = CapacitorApp.addListener('appUrlOpen', ({ url }) => {
      if (mounted) void handleAndroidUrl(url);
    });
    void CapacitorApp.getLaunchUrl().then((launch) => {
      if (mounted && launch?.url) void handleAndroidUrl(launch.url);
    });

    return () => {
      mounted = false;
      void listener.then((subscription) => subscription.remove());
    };
  }, []);

  return <RouterProvider router={router} />;
}

export default App;
