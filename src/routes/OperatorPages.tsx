import { ACTIVE_DEMO_ACCOUNT } from '../lib/demoMode';
import { signOut } from '../lib/auth';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { InboundLikeCard } from '../components/operator/InboundLikeCard';
import { InboundLikeDetail } from '../components/operator/InboundLikeDetail';
import { OperatorHome } from '../components/operator/OperatorHome';
import { DiscoveryProfileForm } from '../components/operator/DiscoveryProfileForm';
import { DiscoveryProfileList } from '../components/operator/DiscoveryProfileList';
import { RelationshipStatusBadge } from '../components/operator/RelationshipStatusBadge';
import { ChatThread } from '../components/messages/ChatThread';
import { ConversationList } from '../components/messages/ConversationList';
import { PageShell } from '../components/PageShell';
import { SwipeDeck } from '../components/normal/SwipeDeck';
import {
  fetchDeletionRequestsForOperator,
  updateDeletionRequestForOperator
} from '../lib/deletionRequests';
import {
  archiveDiscoveryProfile,
  createDiscoveryProfile,
  getDiscoveryProfileForOperator,
  listAllDiscoveryProfilesForOperator,
  updateDiscoveryProfile,
  updateDiscoveryProfileSortOrder
} from '../lib/discoveryProfiles';
import {
  fetchOperatorMessagingConversation,
  fetchOperatorMessagingConversations,
  fetchMessages,
  markReceivedMessagesRead,
  sendCurrentUserMessage,
  subscribeToConversationMessages,
  type MessagingConversation
} from '../lib/messages';
import {
  addOperatorNote,
  decideRelationship,
  fetchOperatorInboundContext,
  fetchOperatorInboundContexts,
  matchRelationshipBack
} from '../lib/relationships';
import type {
  DeletionRequest,
  DeletionRequestStatus,
  InboundRelationshipContext,
  DiscoveryProfile,
  DiscoveryProfileInsert,
  DiscoveryProfileUpdate,
  Message,
  RelationshipStatus
} from '../types';

function useOperatorContexts(status?: RelationshipStatus) {
  const [contexts, setContexts] = useState<InboundRelationshipContext[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        setContexts(await fetchOperatorInboundContexts(status));
      } catch {
        setError('Unable to load Jared relationship context.');
      } finally {
        setLoading(false);
      }
    },
    [status]
  );

  useEffect(() => {
    let mounted = true;

    fetchOperatorInboundContexts(status)
      .then((nextContexts) => {
        if (mounted) {
          setContexts(nextContexts);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load Jared relationship context.');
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
  }, [status]);

  return { contexts, loading, error, reload: load };
}

function EmptyOperatorState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-blush-100 bg-cream-50/80 p-5 text-sm leading-6 text-ink-600">
      <p className="font-bold text-ink-900">{title}</p>
      <p className="mt-2">{description}</p>
    </div>
  );
}

export function OperatorHomePage() {
  const pending = useOperatorContexts('pending');
  const matched = useOperatorContexts('matched');
  const [activeProfiles, setActiveProfiles] = useState<DiscoveryProfile[]>([]);

  useEffect(() => {
    let mounted = true;

    listAllDiscoveryProfilesForOperator()
      .then((profiles) => {
        if (mounted) {
          setActiveProfiles(profiles.filter((profile) => profile.active && !profile.archived));
        }
      })
      .catch(() => {
        if (mounted) {
          setActiveProfiles([]);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <OperatorHome
      activeProfiles={activeProfiles}
      matchedContexts={matched.contexts}
      pendingContexts={pending.contexts}
    />
  );
}

export function OperatorInboundPage() {
  const { contexts, loading, error } = useOperatorContexts('pending');

  return (
    <PageShell title="Likes">
      <div className="space-y-4">
        {loading ? (
          <EmptyOperatorState
            title="Loading inbound likes"
            description="Checking the protected relationship queue."
          />
        ) : null}
        {error ? <EmptyOperatorState title="Inbound unavailable" description={error} /> : null}
        {!loading && !error && !contexts.length ? (
          <EmptyOperatorState title="No pending likes" description="New likes will appear here." />
        ) : null}
        {contexts.map((context) => (
          <InboundLikeCard context={context} key={context.relationship.id} />
        ))}
      </div>
    </PageShell>
  );
}

export function OperatorInboundDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [context, setContext] = useState<InboundRelationshipContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('Choose Match Back, Pass, or Archive when ready.');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (showLoading = true) => {
      if (!id) {
        setError('Missing relationship id.');
        setLoading(false);
        return;
      }

      if (showLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        setContext(await fetchOperatorInboundContext(id));
      } catch {
        setError('Unable to load this inbound like.');
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    let mounted = true;

    if (!id) {
      Promise.resolve().then(() => {
        if (mounted) {
          setLoading(false);
          setError('Missing relationship id.');
        }
      });
      return () => {
        mounted = false;
      };
    }

    fetchOperatorInboundContext(id)
      .then((nextContext) => {
        if (mounted) {
          setContext(nextContext);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load this inbound like.');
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
  }, [id]);

  async function handleDecision(decision: Exclude<RelationshipStatus, 'pending'>) {
    if (!id) {
      return;
    }

    setStatus('Saving Jared decision…');
    const result =
      decision === 'matched'
        ? await matchRelationshipBack(id)
        : await decideRelationship(id, decision);

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
      return;
    }

    setStatus(
      decision === 'matched'
        ? 'Matched and conversation opened.'
        : `Relationship marked ${decision}.`
    );
    await load();

    if (decision !== 'matched') {
      navigate('/operator/inbound');
    }
  }

  async function handleAddNote(note: string): Promise<string | null> {
    if (!id) {
      return 'Missing relationship id.';
    }

    const result = await addOperatorNote(id, note);

    if (result.error) {
      return 'Couldn’t save your changes. Please try again.';
    }

    await load();
    return null;
  }

  if (loading) {
    return (
      <PageShell
        title="Loading this inbound like."
        description="Fetching protected Jared context."
      />
    );
  }

  if (error || !context) {
    return (
      <PageShell
        title="This inbound like is unavailable."
        description={error ?? 'No relationship matched this id.'}
      >
        <Link
          className="rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow"
          to="/operator/inbound"
        >
          Back to inbound
        </Link>
      </PageShell>
    );
  }

  return (
    <InboundLikeDetail
      context={context}
      decisionStatus={status}
      onAddNote={handleAddNote}
      onDecide={handleDecision}
    />
  );
}

export function OperatorMatchesPage() {
  const { contexts, loading, error } = useOperatorContexts('matched');

  return (
    <PageShell title="Matches">
      <div className="space-y-4">
        {loading ? (
          <EmptyOperatorState
            title="Loading matches"
            description="Checking matched relationships."
          />
        ) : null}
        {error ? <EmptyOperatorState title="Matches unavailable" description={error} /> : null}
        {!loading && !error && !contexts.length ? (
          <EmptyOperatorState
            title="No active matches"
            description="Match with someone who liked you to start a conversation."
          />
        ) : null}
        {contexts.map((context) => (
          <article
            className="rounded-app border border-white/80 bg-white/84 p-5 shadow-card backdrop-blur-xl"
            key={context.relationship.id}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
                  Matched user
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold leading-none tracking-[-0.04em] text-merlot-900">
                  {context.userProfile?.display_name ?? 'Unknown user'}
                </h2>
                <p className="mt-2 text-sm text-ink-600">
                  {context.userProfile?.city ?? 'City not shared'}
                </p>
              </div>
              <RelationshipStatusBadge status={context.relationship.status} />
            </div>
            <p className="mt-5 rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm leading-6 text-ink-600">
              {context.latestMessage?.body ?? 'No messages yet.'}
            </p>
          </article>
        ))}
      </div>
    </PageShell>
  );
}

export function OperatorMessagesPage() {
  const [conversations, setConversations] = useState<MessagingConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }
    setError(null);

    try {
      setConversations(await fetchOperatorMessagingConversations());
    } catch {
      setError('Unable to load Jared conversations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    fetchOperatorMessagingConversations()
      .then((nextConversations) => {
        if (mounted) {
          setConversations(nextConversations);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load Jared conversations.');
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

  return (
    <PageShell title="Messages">
      <div className="space-y-4">
        {loading ? (
          <EmptyOperatorState
            title="Loading conversations"
            description="Checking open matched conversations."
          />
        ) : null}
        {error ? <EmptyOperatorState title="Messages unavailable" description={error} /> : null}
        <ConversationList basePath="/operator/messages" conversations={conversations} />
        <button
          className="rounded-full border border-blush-100 bg-cream-50/80 px-4 py-2 text-sm font-extrabold text-blush-600"
          onClick={() => void load(false)}
          type="button"
        >
          Refresh inbox
        </button>
      </div>
    </PageShell>
  );
}

export function OperatorMessagesDetailPage() {
  const { id } = useParams();
  const [conversation, setConversation] = useState<MessagingConversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [realtimeText, setRealtimeText] = useState('');

  const load = useCallback(
    async (showLoading = true) => {
      if (!id) {
        setError('Missing conversation id.');
        setLoading(false);
        return;
      }

      if (showLoading) {
        setLoading(true);
      }
      setError(null);

      try {
        const nextConversation = await fetchOperatorMessagingConversation(id);
        setConversation(nextConversation);
        setMessages(nextConversation ? await fetchMessages(nextConversation.conversation.id) : []);
        if (nextConversation) {
          void markReceivedMessagesRead(nextConversation.conversation.id);
        }
      } catch {
        setError('Unable to load this conversation.');
      } finally {
        setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    let mounted = true;

    if (!id) {
      Promise.resolve().then(() => {
        if (mounted) {
          setError('Missing conversation id.');
          setLoading(false);
        }
      });
      return () => {
        mounted = false;
      };
    }

    fetchOperatorMessagingConversation(id)
      .then(async (nextConversation) => {
        const nextMessages = nextConversation
          ? await fetchMessages(nextConversation.conversation.id)
          : [];
        if (mounted) {
          setConversation(nextConversation);
          setMessages(nextMessages);
        }
        if (nextConversation) {
          void markReceivedMessagesRead(nextConversation.conversation.id);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load this conversation.');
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
  }, [id]);

  useEffect(() => {
    if (!conversation) {
      return;
    }

    const subscription = subscribeToConversationMessages(conversation.conversation.id, () => {
      fetchMessages(conversation.conversation.id)
        .then(setMessages)
        .catch(() => setRealtimeText('Couldn’t load new messages. Try refreshing.'));
    });
    Promise.resolve().then(() => {
      setRealtimeText(subscription.realtime ? '' : 'Refresh to check for replies.');
    });

    return subscription.unsubscribe;
  }, [conversation]);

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
        <EmptyOperatorState
          title="Loading conversation"
          description="Checking relationship and conversation status before enabling replies."
        />
      ) : null}
      {error ? <EmptyOperatorState title="Message thread unavailable" description={error} /> : null}
      {!loading && !conversation ? (
        <EmptyOperatorState
          title="Start the conversation"
          description="No matched open conversation was found for this route."
        />
      ) : null}
      {conversation ? (
        <ChatThread
          conversation={conversation}
          currentUserId={conversation.conversation.operator_user_id}
          disabledReason="Jared replies only when the relationship is matched and the conversation is open."
          messages={messages}
          onRefresh={() => void load(false)}
          onSend={handleSend}
          statusText={realtimeText}
        />
      ) : null}
    </PageShell>
  );
}

export function DiscoveryProfilesPage() {
  const [profiles, setProfiles] = useState<DiscoveryProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
    }
    setError(null);

    try {
      setProfiles(await listAllDiscoveryProfilesForOperator());
    } catch {
      setError('Unable to load Jared profiles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    listAllDiscoveryProfilesForOperator()
      .then((nextProfiles) => {
        if (mounted) {
          setProfiles(nextProfiles);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load Jared profiles.');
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

  async function handleMutation(
    action: () => Promise<{ error: Error | null; demoMode: boolean }>,
    fallbackStatus: string
  ) {
    setStatus(null);
    const result = await action();

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
      return;
    }

    setStatus(result.demoMode ? 'Demo mode: write skipped safely.' : fallbackStatus);
    await load(false);
  }

  return (
    <PageShell title="Discovery profiles" description="Choose which profiles appear in discovery.">
      <div className="mb-5 flex flex-wrap gap-3">
        <Link
          className="rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow"
          to="/operator/profiles/new"
        >
          New profile
        </Link>
        <button
          className="rounded-full border border-blush-100 bg-cream-50/80 px-5 py-3 text-sm font-extrabold text-merlot-900"
          onClick={() => void load(false)}
          type="button"
        >
          Refresh
        </button>
      </div>
      {loading ? (
        <EmptyOperatorState title="Loading profiles" description="Loading your profiles." />
      ) : null}
      {error ? <EmptyOperatorState title="Profiles unavailable" description={error} /> : null}
      {status ? <EmptyOperatorState title="Profile update" description={status} /> : null}
      <DiscoveryProfileList
        onArchive={(profile) =>
          void handleMutation(
            () => archiveDiscoveryProfile(profile.id),
            'Profile archived without hard-deleting it.'
          )
        }
        onMove={(profile, direction) =>
          void handleMutation(
            () => updateDiscoveryProfileSortOrder(profiles, profile.id, direction),
            'Profile sort order updated.'
          )
        }
        onToggleActive={(profile) =>
          void handleMutation(
            () =>
              updateDiscoveryProfile(profile.id, {
                active: !profile.active,
                archived: profile.archived && !profile.active ? false : profile.archived
              }),
            'Profile active state updated.'
          )
        }
        onToggleDemo={(profile) =>
          void handleMutation(
            () => updateDiscoveryProfile(profile.id, { demo_eligible: !profile.demo_eligible }),
            'Profile demo eligibility updated.'
          )
        }
        profiles={profiles}
      />
    </PageShell>
  );
}

export function DiscoveryProfileNewPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | null>(null);

  async function handleCreate(input: DiscoveryProfileInsert | DiscoveryProfileUpdate) {
    setStatus(null);
    const result = await createDiscoveryProfile(input as DiscoveryProfileInsert);

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
      return;
    }

    if (result.demoMode) {
      setStatus('Demo mode: create skipped safely.');
      return;
    }

    navigate(result.data ? `/operator/profiles/${result.data.id}` : '/operator/profiles');
  }

  return (
    <PageShell
      title="Create a new profile card."
      description="Draft profiles can stay inactive until Jared is ready to add them to the normal swipe deck."
    >
      {status ? <EmptyOperatorState title="Create unavailable" description={status} /> : null}
      <DiscoveryProfileForm onSubmit={handleCreate} profile={null} />
    </PageShell>
  );
}

export function DiscoveryProfileEditPage() {
  const { id } = useParams();
  const [profile, setProfile] = useState<DiscoveryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) {
      setError('Missing profile id.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setProfile(await getDiscoveryProfileForOperator(id));
    } catch {
      setError('Unable to load this Jared profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let mounted = true;

    if (!id) {
      Promise.resolve().then(() => {
        if (mounted) {
          setError('Missing profile id.');
          setLoading(false);
        }
      });

      return () => {
        mounted = false;
      };
    }

    getDiscoveryProfileForOperator(id)
      .then((nextProfile) => {
        if (mounted) {
          setProfile(nextProfile);
        }
      })
      .catch(() => {
        if (mounted) {
          setError('Unable to load this Jared profile.');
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
  }, [id]);

  async function handleUpdate(input: DiscoveryProfileInsert | DiscoveryProfileUpdate) {
    if (!profile) {
      setStatus('Profile is not loaded yet.');
      return;
    }

    setStatus(null);
    const result = await updateDiscoveryProfile(profile.id, input);

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
      return;
    }

    if (result.demoMode) {
      setStatus('Demo mode: update skipped safely.');
      return;
    }

    setStatus('Profile saved.');
    await load();
  }

  return (
    <PageShell title="Edit profile" description="Update the photos and details on this profile.">
      <div className="mb-5 flex flex-wrap gap-3">
        <Link
          className="rounded-full border border-blush-100 bg-cream-50/80 px-5 py-3 text-sm font-extrabold text-merlot-900"
          to="/operator/profiles"
        >
          Back to profiles
        </Link>
      </div>
      {loading ? (
        <EmptyOperatorState title="Loading profile" description="Loading profile details." />
      ) : null}
      {error ? <EmptyOperatorState title="Profile unavailable" description={error} /> : null}
      {status ? <EmptyOperatorState title="Profile save" description={status} /> : null}
      {!loading && !profile ? (
        <EmptyOperatorState
          title="Profile not found"
          description="No Jared profile matched this id or slug."
        />
      ) : null}
      {profile ? <DiscoveryProfileForm onSubmit={handleUpdate} profile={profile} /> : null}
    </PageShell>
  );
}

export function OperatorDemoPage() {
  const accountId = useOutletContext<string>();
  useEffect(() => {
    sessionStorage.setItem(ACTIVE_DEMO_ACCOUNT, accountId);
  }, [accountId]);
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<DiscoveryProfile[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let mounted = true;
    listAllDiscoveryProfilesForOperator()
      .then((rows) => {
        if (mounted) setProfiles(rows.filter((p) => p.active && !p.archived && p.demo_eligible));
      })
      .catch(() => {
        if (mounted) setError(true);
      });
    return () => {
      mounted = false;
    };
  }, []);
  function endDemo() {
    sessionStorage.removeItem(ACTIVE_DEMO_ACCOUNT);
    navigate('/operator', { replace: true });
  }
  return profiles ? (
    <SwipeDeck profiles={profiles} demo onEndDemo={endDemo} />
  ) : (
    <div>
      <p role="status">{error ? 'Couldn’t load profiles.' : 'Loading profiles…'}</p>
      <button className="min-h-11 text-sm font-semibold underline" onClick={endDemo}>
        End demo
      </button>
    </div>
  );
}

export function OperatorSettingsPage() {
  const [requests, setRequests] = useState<DeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setStatus(null);

    try {
      setRequests(await fetchDeletionRequestsForOperator());
    } catch {
      setStatus('Unable to load deletion requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => void load());
  }, [load]);

  async function handleStatusChange(id: string, nextStatus: DeletionRequestStatus) {
    setStatus(`Marking request ${nextStatus}.`);
    const result = await updateDeletionRequestForOperator(id, { status: nextStatus });

    if (result.error) {
      setStatus('Couldn’t save your changes. Please try again.');
      return;
    }

    if (result.demoMode) {
      setStatus(
        'Demo mode did not update the deletion request. End demo mode before changing request status.'
      );
      return;
    }

    setStatus(`Deletion request marked ${nextStatus}.`);
    await load();
  }

  return (
    <PageShell title="Account settings" description="Review account deletion requests.">
      <div className="space-y-4">
        <div className="settings-group">
          <Link className="settings-row" to="/terms">
            Terms of Service
          </Link>
          <Link className="settings-row" to="/privacy">
            Privacy Policy
          </Link>
          <Link className="settings-row" to="/child-safety">
            Child safety standards
          </Link>
          <Link className="settings-row" to="/delete-data">
            Request account deletion
          </Link>
        </div>
        <button
          className="font-bold underline"
          onClick={() =>
            void signOut().catch(() => setStatus('Couldn’t sign out. Please try again.'))
          }
        >
          Sign out
        </button>
        {loading ? (
          <EmptyOperatorState
            title="Loading deletion requests"
            description="Checking requested, completed, and cancelled account deletion records."
          />
        ) : null}
        {status ? (
          <p
            className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4 text-sm font-bold text-merlot-900"
            role="status"
          >
            {status}
          </p>
        ) : null}
        {!loading && !requests.length ? (
          <EmptyOperatorState
            title="No deletion requests"
            description="Signed-in user deletion requests will appear here after submission."
          />
        ) : null}
        {requests.map((request) => (
          <article
            className="rounded-app border border-white/80 bg-white/84 p-5 shadow-card backdrop-blur-xl"
            key={request.id}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
                  Deletion request
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold leading-none tracking-[-0.04em] text-merlot-900">
                  {request.status}
                </h2>
                <p className="mt-2 text-sm leading-6 text-ink-600">User id: {request.user_id}</p>
                <p className="text-sm leading-6 text-ink-600">
                  Requested: {new Date(request.requested_at).toLocaleString()}
                </p>
                {request.completed_at ? (
                  <p className="text-sm leading-6 text-ink-600">
                    Completed: {new Date(request.completed_at).toLocaleString()}
                  </p>
                ) : null}
                {request.cancelled_at ? (
                  <p className="text-sm leading-6 text-ink-600">
                    Cancelled: {new Date(request.cancelled_at).toLocaleString()}
                  </p>
                ) : null}
              </div>
              <div className="grid gap-2 sm:min-w-40">
                {(['requested', 'completed', 'cancelled'] as const).map((nextStatus) => (
                  <button
                    className="rounded-full border border-blush-100 bg-cream-50/80 px-4 py-2 text-sm font-extrabold text-merlot-900 disabled:bg-blush-100 disabled:text-ink-500"
                    disabled={request.status === nextStatus}
                    key={nextStatus}
                    onClick={() => void handleStatusChange(request.id, nextStatus)}
                    type="button"
                  >
                    Mark {nextStatus}
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </div>
    </PageShell>
  );
}
