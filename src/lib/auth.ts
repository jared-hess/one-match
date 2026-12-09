import type { Session, User } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { androidPush, disablePush } from './androidPush';
import { getAuthCallbackUrl, getSupabase } from './supabase';
import { fetchOwnProfile } from './profiles';
import type { Profile } from '../types';

export const ANDROID_AUTH_CALLBACK = 'datejared://auth/callback';

export type AuthState = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
};

export async function getCurrentSession(): Promise<Session | null> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return null;
  }

  const { data, error } = await supabase.client.auth.getSession();

  if (error) {
    throw error;
  }

  return data.session;
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return null;
  }

  const { data, error } = await supabase.client.auth.getUser();

  if (error) {
    throw error;
  }

  return data.user;
}

export async function getAuthState(): Promise<AuthState> {
  const session = await getCurrentSession();
  const user = session?.user ?? null;
  const profile = user ? await fetchOwnProfile() : null;

  return { session, user, profile };
}

const returnAfterSignIn = 'datejared.auth.return';

export async function signInWithGoogle(returnTo?: '/delete-data'): Promise<void> {
  sessionStorage.removeItem(returnAfterSignIn);
  const supabase = getSupabase();

  if (!supabase.available) {
    throw new Error(supabase.reason);
  }

  const native = Capacitor.isNativePlatform();
  if (returnTo) sessionStorage.setItem(returnAfterSignIn, returnTo);
  const { data, error } = await supabase.client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: native ? ANDROID_AUTH_CALLBACK : getAuthCallbackUrl(),
      skipBrowserRedirect: native
    }
  });

  if (error) {
    throw error;
  }

  if (native) {
    if (!data.url) throw new Error('Google sign-in did not return a browser URL.');
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({ url: data.url });
  }
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return;
  }

  if (androidPush) {
    const user = await getCurrentUser();
    if (user) await disablePush(user.id);
  }
  const { error } = await supabase.client.auth.signOut();

  if (error) {
    throw error;
  }
}

export async function handleAuthCallback(): Promise<string> {
  const returnTo = sessionStorage.getItem(returnAfterSignIn);
  sessionStorage.removeItem(returnAfterSignIn);
  if (returnTo === '/delete-data') return returnTo;
  const state = await getAuthState();
  return getPostAuthRoute(state.profile);
}

export function getPostAuthRoute(profile: Profile | null): string {
  if (!profile) {
    return '/complete-profile';
  }

  if (profile.role === 'operator') {
    return '/operator';
  }

  if (!profile.age_confirmed || !profile.onboarding_completed_at) {
    return '/complete-profile';
  }

  return '/swipe';
}
