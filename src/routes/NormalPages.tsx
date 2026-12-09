import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, FileText, Flag, Shield, UserRoundPen } from 'lucide-react';
import { SupportEmail } from '../components/SupportEmail';
import { ProfileForm } from '../components/normal/ProfileForm';
import { fetchOwnProfile } from '../lib/profiles';
import { ChatThread } from '../components/messages/ChatThread';
import { ProfileDetailSheet } from '../components/normal/ProfileDetailSheet';
import { SwipeDeck } from '../components/normal/SwipeDeck';
import { getCurrentUser, signInWithGoogle, signOut } from '../lib/auth';
import { createOwnDeletionRequest, fetchOwnDeletionRequests } from '../lib/deletionRequests';
import { getVisibleDiscoveryProfile, listActiveDiscoveryProfiles } from '../lib/discoveryProfiles';
import {
  fetchMessages,
  fetchNormalMessagingState,
  markReceivedMessagesRead,
  sendCurrentUserMessage,
  subscribeToConversationMessages,
  type NormalMessagingState
} from '../lib/messages';
import type { DiscoveryProfile, Message, Profile } from '../types';
import { PageShell } from '../components/PageShell';

export function SwipePage() {
  const [profiles, setProfiles] = useState<DiscoveryProfile[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    listActiveDiscoveryProfiles()
      .then((rows) => {
        if (mounted) setProfiles(rows);
      })
      .catch(() => {
        if (mounted) setError(true);
      });
    return () => {
      mounted = false;
    };
  }, [attempt]);
  if (error)
    return (
      <section>
        <p>Couldn’t load profiles.</p>
        <button
          onClick={() => {
            setError(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </section>
    );
  if (!profiles) return <p role="status">Loading profiles…</p>;
  return <SwipeDeck profiles={profiles} />;
}

export function ProfileDetailPage() {
  const { id } = useParams();
  const [profile, setProfile] = useState<DiscoveryProfile | null>(null);

  useEffect(() => {
    let mounted = true;
    getVisibleDiscoveryProfile(id ?? '').then((nextProfile) => {
      if (mounted) {
        setProfile(nextProfile);
      }
    });
    return () => {
      mounted = false;
    };
  }, [id]);

  if (!profile) {
    return (
      <PageShell
        title="Profile not found."
        description="Return to Discover to see available profiles."
      />
    );
  }

  return <ProfileDetailSheet profile={profile} />;
}

export function MessagesPage() {
  const [state, setState] = useState<NormalMessagingState | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realtimeText, setRealtimeText] = useState('');

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }
    setError(null);

    try {
      const nextState = await fetchNormalMessagingState();
      setState(nextState);
      setMessages(nextState.state === 'ready' ? nextState.messages : []);
      if (nextState.state === 'ready') {
        void markReceivedMessagesRead(nextState.item.conversation.id);
      }
    } catch {
      setError('Unable to load your conversation.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    fetchNormalMessagingState()
      .then((nextState) => {
        if (mounted) {
          setState(nextState);
          setMessages(nextState.state === 'ready' ? nextState.messages : []);
        }
        if (nextState.state === 'ready') {
          void markReceivedMessagesRead(nextState.item.conversation.id);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load your conversation.');
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (state?.state !== 'ready') {
      return;
    }

    const subscription = subscribeToConversationMessages(state.item.conversation.id, () => {
      fetchMessages(state.item.conversation.id)
        .then(setMessages)
        .catch(() => setRealtimeText('Couldn’t load new messages. Try refreshing.'));
    });
    Promise.resolve().then(() => {
      setRealtimeText(subscription.realtime ? '' : 'Refresh to check for replies.');
    });

    return subscription.unsubscribe;
  }, [state]);

  const conversation = state?.state === 'ready' ? state.item : null;
  const currentUserId = state?.currentUserId ?? null;
  const blockedDescription =
    state?.state === 'blocked'
      ? state.description
      : 'Messaging opens only after You and Jared matched.';

  async function handleSend(body: string) {
    if (!conversation) {
      return;
    }

    const result = await sendCurrentUserMessage(conversation.conversation.id, body);
    if (result.error) {
      setError('Couldn’t save your changes. Please try again.');
      return;
    }
    await load(false);
  }

  return (
    <PageShell title="Messages">
      {loading ? (
        <p className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm text-ink-600">
          Loading your conversation.
        </p>
      ) : null}
      {error ? (
        <p className="mb-4 rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm font-bold text-merlot-900">
          {error}
        </p>
      ) : null}
      {!loading && state?.state === 'blocked' ? (
        <p>Your conversations will appear here when you match.</p>
      ) : null}
      {conversation ? (
        <ChatThread
          conversation={conversation}
          currentUserId={currentUserId}
          disabledReason={blockedDescription}
          messages={messages}
          onRefresh={() => void load(false)}
          onSend={handleSend}
          statusText={realtimeText}
        />
      ) : null}
    </PageShell>
  );
}

export function DeleteDataPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [status, setStatus] = useState<string>('Checking sign-in status.');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;

    getCurrentUser()
      .then((user) => {
        if (mounted) {
          setSignedIn(Boolean(user));
          setStatus(
            user
              ? 'You can submit a deletion request for this signed-in account.'
              : 'Sign in with Google first so DateJared can connect the deletion request to the correct account.'
          );
        }
      })
      .catch(() => {
        if (mounted) {
          setSignedIn(false);
          setStatus('Sign-in status is unavailable.');
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  async function handleRequestDeletion() {
    setBusy(true);
    setStatus('Submitting your deletion request.');

    try {
      if (!signedIn) {
        await signInWithGoogle('/delete-data');
        return;
      }
      const result = await createOwnDeletionRequest();
      if (result.error || result.demoMode) throw new Error();
      setStatus('Deletion request submitted. You can track your request in Settings.');
    } catch {
      setStatus('Couldn’t finish your request. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell
      title="Request account and data deletion"
      description="Signed-in users can ask DateJared to delete account, profile, message, photo, and relationship data tied to their account."
    >
      <div className="space-y-4">
        <p className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm leading-6 text-ink-600">
          Sign in with the Google account you used for DateJared, then select Request deletion. You
          can do this here in your browser, even after uninstalling the app. If you have lost
          access, <SupportEmail subject="Account deletion">request help with deletion</SupportEmail>
          .
        </p>
        <p
          className="rounded-3xl border border-blush-100 bg-white/70 p-4 text-sm font-bold leading-6 text-merlot-900"
          role="status"
        >
          {status}
        </p>
        <button
          className="w-full rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-500"
          disabled={signedIn === null || busy}
          onClick={() => void handleRequestDeletion()}
          type="button"
        >
          {signedIn === false
            ? 'Sign in with Google'
            : busy
              ? 'Submitting request'
              : 'Request deletion'}
        </button>
        <Link className="inline-flex text-sm font-bold text-blush-600" to="/privacy">
          Read the privacy policy
        </Link>
      </div>
    </PageShell>
  );
}

export function EditProfilePage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetchOwnProfile()
      .then((row) => {
        if (!active) return;
        if (row?.role === 'user') setProfile(row);
        else setFailed(true);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  if (failed)
    return (
      <PageShell title="Edit profile">
        <p role="alert">Couldn’t load your profile.</p>
        <button
          className="min-h-11 font-bold text-merlot-900"
          onClick={() => {
            setFailed(false);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </PageShell>
    );
  if (!profile) return <p role="status">Loading your profile…</p>;
  return (
    <ProfileForm
      profile={profile}
      onComplete={() => navigate('/settings', { replace: true, state: { profileSaved: true } })}
      onCancel={() => navigate('/settings', { replace: true })}
    />
  );
}

export function SettingsPage() {
  const { state } = useLocation();
  const [requests, setRequests] = useState<
    Array<{ id: string; status: string; requested_at: string }>
  >([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const nextRequests = await fetchOwnDeletionRequests();
      setRequests(
        nextRequests.map((request) => ({
          id: request.id,
          status: request.status,
          requested_at: request.requested_at
        }))
      );
    } catch {
      setStatus('Unable to load settings.');
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => void load());
  }, [load]);

  async function handleRequestDeletion() {
    setBusy(true);
    setStatus('Submitting your deletion request.');
    const result = await createOwnDeletionRequest();

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
    } else if (result.demoMode) {
      setStatus(
        'Demo mode did not write a deletion request. End demo mode and sign in to submit one.'
      );
    } else {
      setStatus('Deletion request submitted.');
      await load();
    }

    setBusy(false);
  }

  async function handleSignOut() {
    setBusy(true);
    await signOut();
    setStatus('Signed out.');
    setBusy(false);
  }

  return (
    <PageShell title="Settings">
      <div className="member-settings">
        <div className="settings-group">
          <Link to="/settings/profile" className="settings-row">
            <UserRoundPen size={22} aria-hidden="true" />
            Edit profile
            <ChevronRight className="ml-auto" size={18} aria-hidden="true" />
          </Link>
          <Link to="/privacy" className="settings-row">
            <Shield size={22} aria-hidden="true" /> Privacy policy
            <ChevronRight className="ml-auto" size={18} aria-hidden="true" />
          </Link>
          <Link to="/terms" className="settings-row">
            <FileText size={22} aria-hidden="true" /> Terms of Service
            <ChevronRight className="ml-auto" size={18} aria-hidden="true" />
          </Link>
          <Link to="/child-safety" className="settings-row">
            <Flag size={22} aria-hidden="true" /> Child safety standards
            <ChevronRight className="ml-auto" size={18} aria-hidden="true" />
          </Link>
        </div>
        {state?.profileSaved && (
          <p role="status" className="text-sm text-ink-600">
            Profile updated.
          </p>
        )}
        <section className="border-t border-blush-100 pt-5">
          <h2 className="font-display text-lg font-bold text-merlot-900">Account</h2>
          <p className="text-sm leading-6 text-ink-600 empty:hidden" role="status">
            {status}
          </p>
          <button
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-blush-600"
            disabled={busy}
            onClick={() => void handleRequestDeletion()}
            type="button"
          >
            Request account deletion
          </button>
          {requests.length ? (
            <ul className="mt-4 space-y-2">
              {requests.map((request) => (
                <li
                  className="rounded-2xl border border-blush-100 bg-cream-50/80 p-3 text-sm text-ink-600"
                  key={request.id}
                >
                  <span className="font-bold text-merlot-900">{request.status}</span> · requested{' '}
                  {new Date(request.requested_at).toLocaleDateString()}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        <button
          className="w-full rounded-full border border-blush-100 bg-cream-50/70 px-5 py-3 text-sm font-extrabold text-merlot-900"
          disabled={busy}
          onClick={() => void handleSignOut()}
          type="button"
        >
          Sign out
        </button>
      </div>
    </PageShell>
  );
}
