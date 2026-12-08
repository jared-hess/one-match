import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, UserRoundPen } from 'lucide-react';
import { ProfileForm } from '../components/normal/ProfileForm';
import { fetchOwnProfile } from '../lib/profiles';
import { ChatThread } from '../components/messages/ChatThread';
import { ProfileDetailSheet } from '../components/normal/ProfileDetailSheet';
import { SwipeDeck } from '../components/normal/SwipeDeck';
import { getCurrentUser, signOut } from '../lib/auth';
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

function PolicySection({ title, children }: { title: string; children: string }) {
  return (
    <section className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4">
      <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-merlot-900">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-6 text-ink-600">{children}</p>
    </section>
  );
}

export function PrivacyPage() {
  return (
    <PageShell
      title="Privacy Policy"
      description="A plain-language summary of how DateJared handles account, profile, and deletion data for adults 18 and older."
    >
      <div className="space-y-4">
        <PolicySection title="Adults only">
          DateJared is for people who confirm they are 18 or older. Do not use the service if you
          are under 18.
        </PolicySection>
        <PolicySection title="Minimal data collection">
          We collect only the details needed for sign-in and dating: Google sign-in identity, email,
          display name, age confirmation, general city, profile text, choices, matches, messages,
          and account safety records.
        </PolicySection>
        <PolicySection title="Location boundaries">
          DateJared asks for a general city only. It does not request precise location, background
          tracking, or live device location.
        </PolicySection>
        <PolicySection title="Private profiles">
          Your account profile is private. The account operator can review incoming likes and
          matched conversations.
        </PolicySection>
        <PolicySection title="Photos and processors">
          Google provides sign-in. We use a hosting provider to store account details, profiles,
          photos, likes, messages, and deletion requests.
        </PolicySection>
        <PolicySection title="No sale of data">
          DateJared does not sell personal data. Account data is used to run sign-in, profile
          completion, matching, messaging, moderation, safety, and deletion workflows.
        </PolicySection>
        <PolicySection title="Deletion process">
          Signed-in users can request account and data deletion in Settings and follow the status
          there.
        </PolicySection>
      </div>
    </PageShell>
  );
}

export function TermsPage() {
  return (
    <PageShell
      title="Terms of Service"
      description="Use DateJared respectfully, honestly, and only if you are an adult."
    >
      <div className="space-y-4">
        <PolicySection title="Eligibility">
          You must be 18 or older and able to use this service responsibly. You agree not to
          misrepresent your age, identity, or intent.
        </PolicySection>
        <PolicySection title="Account conduct">
          Use respectful profile text, messages, and photos. Do not upload illegal, explicit,
          harassing, or non-consensual content.
        </PolicySection>
        <PolicySection title="No public directory">
          You need an account to browse profiles. Account profiles are private.
        </PolicySection>
        <PolicySection title="Safety controls">
          Jared may review inbound interest, messages, and account signals to keep the experience
          safe, respond to deletion requests, and close access where needed.
        </PolicySection>
        <PolicySection title="Data deletion">
          You can request deletion of account and profile data from the delete-data route or
          settings after sign-in. Some records may need short retention for safety, abuse
          prevention, or operational integrity.
        </PolicySection>
      </div>
    </PageShell>
  );
}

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

    const result = await createOwnDeletionRequest();

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
    } else if (result.demoMode) {
      setStatus(
        'Demo mode did not write a deletion request. End demo mode and sign in to submit one.'
      );
    } else {
      setStatus('Deletion request submitted. You can track your request in Settings.');
    }

    setBusy(false);
  }

  return (
    <PageShell
      title="Request account and data deletion"
      description="Signed-in users can ask DateJared to delete account, profile, message, photo, and relationship data tied to their account."
    >
      <div className="space-y-4">
        <p className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm leading-6 text-ink-600">
          Anonymous visitors cannot create deletion requests because there is no verified account to
          delete. Sign in with Google, then return here or use Settings to submit the request.
        </p>
        <p
          className="rounded-3xl border border-blush-100 bg-white/70 p-4 text-sm font-bold leading-6 text-merlot-900"
          role="status"
        >
          {status}
        </p>
        <button
          className="w-full rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-500"
          disabled={!signedIn || busy}
          onClick={() => void handleRequestDeletion()}
          type="button"
        >
          {busy ? 'Submitting request' : 'Request deletion'}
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
  const [status, setStatus] = useState<string>('Loading account controls.');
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
      setStatus(
        nextRequests.length
          ? 'Deletion request history loaded.'
          : 'No deletion request is currently on file for this account.'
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
      <div className="space-y-4">
        <Link
          to="/settings/profile"
          className="flex min-h-14 items-center gap-3 rounded-3xl border border-blush-100 bg-white p-4 font-bold text-merlot-900"
        >
          <UserRoundPen size={22} aria-hidden="true" />
          Edit profile
          <ChevronRight className="ml-auto" size={18} aria-hidden="true" />
        </Link>
        {state?.profileSaved && (
          <p role="status" className="text-sm text-ink-600">
            Profile updated.
          </p>
        )}
        <section className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-merlot-900">
            Privacy
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">
            Your account profile is private. Only your city is requested.
          </p>
        </section>
        <section className="rounded-3xl border border-blush-100 bg-white/70 p-4">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-merlot-900">
            Delete data
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-600" role="status">
            {status}
          </p>
          <button
            className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-blush-600 underline underline-offset-4"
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
