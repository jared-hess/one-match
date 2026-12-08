import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getSupabase } from '../lib/supabase';
import { fetchOwnProfile } from '../lib/profiles';
import { signInWithGoogle } from '../lib/auth';
import type { Profile } from '../types';
import { ProfileForm } from './normal/ProfileForm';
import { ACTIVE_DEMO_ACCOUNT } from '../lib/demoMode';
import { AppShell } from './AppShell';

export function AuthGate() {
  const backend = getSupabase();
  const [userId, setUserId] = useState<string | null | undefined>(
    backend.available ? undefined : null
  );
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!backend.available) return;
    const { data } = backend.client.auth.onAuthStateChange((_event, session) => {
      if (!session) sessionStorage.removeItem(ACTIVE_DEMO_ACCOUNT);
      setUserId(session?.user.id ?? null);
      setBusy(false);
    });
    return () => data.subscription.unsubscribe();
  }, [backend]);
  async function signIn() {
    setError(false);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (userId === undefined) return <main aria-busy="true" />;
  if (userId) return <SignedInApp key={userId} />;
  return (
    <main className="sign-in-screen">
      <div className="sign-in-brand">
        <img src="/brand-mark.svg" alt="" width="80" height="80" />
        <h1>
          Date<span>Jared</span>
        </h1>
      </div>
      <div className="sign-in-action">
        <button className="google-sign-in" disabled={busy} aria-busy={busy} onClick={signIn}>
          <img src="/google-sign-in-light.png" alt="Sign in with Google" />
        </button>
        {error && <p role="alert">Sign-in is unavailable. Please try again.</p>}
      </div>
    </main>
  );
}

function SignedInApp() {
  const { pathname } = useLocation();
  const [profile, setProfile] = useState<Profile | null | undefined>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState(false);
  function refresh() {
    setError(false);
    setProfile(undefined);
    setAttempt((value) => value + 1);
  }
  useEffect(() => {
    let active = true;
    fetchOwnProfile()
      .then((value) => {
        if (active) setProfile(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  if (error)
    return (
      <main className="p-6">
        <p>Couldn’t load your account.</p>
        <button onClick={refresh}>Try again</button>
      </main>
    );
  if (profile === undefined) return <main aria-busy="true" />;
  const operator = profile?.role === 'operator';
  if (
    operator &&
    sessionStorage.getItem(ACTIVE_DEMO_ACCOUNT) === profile.user_id &&
    pathname !== '/operator/demo'
  )
    return <Navigate to="/operator/demo" replace />;
  if (operator && !pathname.startsWith('/operator')) return <Navigate to="/operator" replace />;
  if (!operator && pathname.startsWith('/operator')) return <Navigate to="/" replace />;
  if (!operator && (!profile?.age_confirmed || !profile.onboarding_completed_at))
    return (
      <main className="mx-auto max-w-md p-5">
        <ProfileForm profile={profile} onComplete={refresh} />
      </main>
    );
  return (
    <AppShell
      accountId={profile!.user_id}
      navigation={pathname === '/operator/demo' ? undefined : operator ? 'operator' : 'participant'}
    />
  );
}
