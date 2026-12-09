import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { getSupabase } from '../lib/supabase';
import { acceptCurrentTerms, fetchOwnProfile, TERMS_VERSION } from '../lib/profiles';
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
      <img className="sign-in-photo" src="/welcome-table.jpg" alt="" fetchPriority="high" />
      <div className="sign-in-panel">
        <div className="sign-in-brand">
          <img src="/brand-mark.svg" alt="" width="60" height="60" />
          <h1>
            Date<span>Jared</span>
          </h1>
        </div>
        <button className="google-sign-in" disabled={busy} aria-busy={busy} onClick={signIn}>
          <img src="/google-g.png" width="20" height="20" alt="" />
          <span>Sign in with Google</span>
        </button>
        {error && <p role="alert">Sign-in is unavailable. Please try again.</p>}
        <p className="sign-in-fine-print">
          By signing in, you agree to our <Link to="/terms">Terms of Service</Link>.
          <br /> Learn how we use your data in our <Link to="/privacy">Privacy Policy</Link>.
        </p>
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
    profile &&
    (operator || (profile.age_confirmed && profile.onboarding_completed_at)) &&
    profile.terms_version !== TERMS_VERSION
  )
    return <TermsReview userId={profile.user_id} onAccept={refresh} />;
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

function TermsReview({ userId, onAccept }: { userId: string; onAccept: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function accept() {
    setBusy(true);
    setFailed(false);
    try {
      await acceptCurrentTerms(userId);
      onAccept();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <main className="policy mx-auto max-w-md px-6 py-12">
      <h1 className="font-display text-3xl font-bold text-merlot-900">Review our terms</h1>
      <p className="my-4">
        Please read the <Link to="/terms">Terms of Service</Link> before continuing. Our{' '}
        <Link to="/privacy">Privacy Policy</Link> explains how DateJared handles your data.
      </p>
      <button
        className="w-full rounded-full bg-blush-500 px-5 py-3 font-bold text-white"
        disabled={busy}
        onClick={accept}
      >
        Agree and continue
      </button>
      {failed && <p role="alert">Couldn’t save your choice. Please try again.</p>}
      <Link className="mt-5 inline-block text-sm" to="/delete-data">
        Request account deletion
      </Link>
    </main>
  );
}
