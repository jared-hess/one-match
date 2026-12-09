import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InboundLikeCard } from './components/operator/InboundLikeCard';
import { InboundLikeDetail } from './components/operator/InboundLikeDetail';
import { DiscoveryProfileForm } from './components/operator/DiscoveryProfileForm';
import { DiscoveryProfilePreview } from './components/operator/DiscoveryProfilePreview';
import { RelationshipStatusBadge } from './components/operator/RelationshipStatusBadge';
import { ChatThread } from './components/messages/ChatThread';
import { fallbackDiscoveryProfiles } from './data/discoveryProfiles';
import { createDiscoveryProfile } from './lib/discoveryProfiles';
import { isMatchedOpenConversation, sendMessage } from './lib/messages';
import {
  addOperatorNote,
  isProfileCompleteForOperator,
  matchRelationshipBack
} from './lib/relationships';
import {
  getDiscoveryProfilePhotoStoragePath,
  DISCOVERY_PROFILE_PHOTOS_BUCKET,
  uploadDiscoveryProfilePhoto
} from './lib/storage';
import { recordSwipe } from './lib/swipes';
import { getSupabaseAvailability } from './lib/supabase';
import { SwipeDeck } from './components/normal/SwipeDeck';
import * as backend from './lib/supabase';
import * as profiles from './lib/profiles';
import * as photoStorage from './lib/storage';
import * as discovery from './lib/discoveryProfiles';
import * as swipes from './lib/swipes';
import { createTestRouter } from './router';
import type {
  Conversation,
  InboundRelationshipContext,
  DiscoveryProfileInsert,
  DiscoveryProfileUpdate,
  Message,
  Relationship
} from './types';

function createInboundContext(
  overrides: Partial<InboundRelationshipContext> = {}
): InboundRelationshipContext {
  return {
    relationship: {
      id: 'relationship-id',
      user_id: 'user-id',
      operator_user_id: 'operator-user-id',
      status: 'pending',
      first_liked_profile_id: fallbackDiscoveryProfiles[0].id,
      latest_liked_profile_id: fallbackDiscoveryProfiles[1].id,
      decided_at: null,
      created_at: '2026-06-12T00:00:00.000Z',
      updated_at: '2026-06-12T00:00:00.000Z'
    },
    userProfile: {
      id: 'profile-id',
      user_id: 'user-id',
      email: null,
      role: 'user',
      display_name: 'Ari',
      city: 'Oakland',
      bio: 'Likes unhurried coffee.',
      looking_for: 'Warm conversation',
      good_first_date: 'A small table near a window',
      social_link: null,
      photo_urls: [],
      terms_version: profiles.TERMS_VERSION,
      age_confirmed: true,
      onboarding_completed_at: null,
      created_at: '2026-06-12T00:00:00.000Z',
      updated_at: '2026-06-12T00:00:00.000Z'
    },
    likedProfiles: [fallbackDiscoveryProfiles[0], fallbackDiscoveryProfiles[1]],
    passedProfiles: [fallbackDiscoveryProfiles[2]],
    firstLikedProfile: fallbackDiscoveryProfiles[0],
    latestLikedProfile: fallbackDiscoveryProfiles[1],
    notes: [],
    conversation: null,
    latestMessage: null,
    ...overrides
  };
}

function createRelationship(overrides: Partial<Relationship> = {}): Relationship {
  return {
    id: 'relationship-id',
    user_id: 'user-id',
    operator_user_id: 'operator-user-id',
    status: 'matched',
    first_liked_profile_id: fallbackDiscoveryProfiles[0].id,
    latest_liked_profile_id: fallbackDiscoveryProfiles[0].id,
    decided_at: '2026-06-12T00:00:00.000Z',
    created_at: '2026-06-12T00:00:00.000Z',
    updated_at: '2026-06-12T00:00:00.000Z',
    ...overrides
  };
}

function createConversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: 'conversation-id',
    relationship_id: 'relationship-id',
    user_id: 'user-id',
    operator_user_id: 'operator-user-id',
    status: 'open',
    created_at: '2026-06-12T00:00:00.000Z',
    updated_at: '2026-06-12T00:00:00.000Z',
    ...overrides
  };
}

function createMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 'message-id',
    conversation_id: 'conversation-id',
    sender_id: 'user-id',
    body: 'Hi Jared',
    read_at: null,
    created_at: '2026-06-12T00:00:00.000Z',
    ...overrides
  };
}

describe('App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it.each([
    '/',
    '/swipe',
    '/profile/card',
    '/onboarding',
    '/preferences',
    '/match',
    '/pending',
    '/settings',
    '/settings/profile',
    '/messages',
    '/operator',
    '/operator/demo',
    '/operator/profiles'
  ])('requires sign-in on %s', async (path) => {
    const list = vi.spyOn(discovery, 'listActiveDiscoveryProfiles');
    render(<RouterProvider router={createTestRouter([path])} />);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Like' })).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('shows the app identity and the branded Google button on the welcome screen', () => {
    render(<RouterProvider router={createTestRouter(['/'])} />);
    expect(screen.getByRole('heading', { name: /date\s*jared/i })).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Sign in with Google' });
    expect(button).toHaveTextContent('Sign in with Google');
    expect(button.querySelector('img')).toHaveAttribute('src', '/google-g.png');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute(
      'href',
      '/terms'
    );
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy'
    );
  });

  it('renders privacy and terms copy with Play Store safety boundaries', () => {
    render(<RouterProvider router={createTestRouter(['/privacy'])} />);

    expect(screen.getByRole('heading', { name: /privacy policy/i })).toBeInTheDocument();
    expect(screen.getByText(/18 or older/i)).toBeInTheDocument();
    expect(screen.getByText(/general city only/i)).toBeInTheDocument();
    expect(screen.getByText(/does not sell personal data/i)).toBeInTheDocument();
    expect(screen.getByText(/Google provides sign-in/i)).toBeInTheDocument();

    render(<RouterProvider router={createTestRouter(['/terms'])} />);

    expect(screen.getByRole('heading', { name: /terms of service/i })).toBeInTheDocument();
    expect(screen.queryByText(/supabase/i)).not.toBeInTheDocument();
    expect(screen.getByText(/You must be 18 or older/i)).toBeInTheDocument();
  });

  it('keeps public policy routes clear of forbidden launch copy', () => {
    const forbiddenCopy = new RegExp(
      [
        ['Tin', 'der'].join(''),
        ['Canonical', ' Jared'].join(''),
        ['multi', 'verse'].join(''),
        ['app', 'lication'].join(''),
        ['app', 'licant'].join(''),
        ['jo', 'ke'].join(''),
        ['lo', 'l'].join(''),
        ['ha', 'ha'].join('')
      ].join('|'),
      'i'
    );

    for (const path of ['/privacy', '/terms', '/delete-data']) {
      const { unmount, container } = render(<RouterProvider router={createTestRouter([path])} />);

      expect(container.textContent).not.toMatch(forbiddenCopy);
      unmount();
    }
  });

  it('gives anonymous delete-data visitors clear non-writing guidance', async () => {
    render(<RouterProvider router={createTestRouter(['/delete-data'])} />);

    expect(
      screen.getByRole('heading', { name: /request account and data deletion/i })
    ).toBeInTheDocument();
    expect(await screen.findByText(/Sign in with Google first/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in with google/i })).toBeEnabled();
    expect(screen.getByRole('link', { name: /help with deletion/i })).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:support@datejared.com')
    );
  });

  it('does not create a Supabase client when public env is missing', () => {
    const availability = getSupabaseAvailability({});

    expect(availability.available).toBe(false);
    expect(availability.client).toBeNull();
    if (!availability.available) {
      expect(availability.reason).toMatch(/not configured/i);
    }
  });

  it('shows Jared inbound user photo context and no-photo fallback without changing liked counts', () => {
    const contextWithPhoto = createInboundContext({
      userProfile: {
        ...createInboundContext().userProfile!,
        photo_urls: ['/user-photo.jpg']
      }
    });

    const { rerender } = render(
      <MemoryRouter>
        <InboundLikeCard context={contextWithPhoto} />
      </MemoryRouter>
    );

    expect(screen.getByAltText(/ari profile/i)).toHaveAttribute('src', '/user-photo.jpg');
    expect(screen.getByText('2')).toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <InboundLikeCard context={createInboundContext()} />
      </MemoryRouter>
    );

    expect(screen.getByText(/no photo shared/i)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('shows liked and passed Jared profile labels in inbound detail only', () => {
    render(
      <InboundLikeDetail
        context={createInboundContext()}
        decisionStatus="Choose a decision."
        onAddNote={async () => null}
        onDecide={async () => undefined}
      />
    );

    expect(
      screen.getByText(/liked: dinner \/ conversation jared, systems \/ software jared/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/passed: cooking \/ home jared/i)).toBeInTheDocument();
    expect(screen.getByText(/no photo shared/i)).toBeInTheDocument();
  });

  it('renders matched badges with readable light and dark variants', () => {
    render(
      <div>
        <RelationshipStatusBadge status="matched" />
        <RelationshipStatusBadge status="matched" tone="dark" />
      </div>
    );

    const badges = screen.getAllByText('Matched');
    expect(badges[0]).toHaveClass('text-merlot-900');
    expect(badges[1]).toHaveClass('text-cream-50');
  });

  it('short-circuits swipe writes in demo mode', async () => {
    const result = await recordSwipe('discovery-profile-id', 'right', { demoMode: true });

    expect(result.demoMode).toBe(true);
    expect(result.error).toBeNull();
    expect(result.data).toBeNull();
  });

  it('renders CMS preview through the normal SwipeCard boundary', () => {
    render(
      <MemoryRouter>
        <DiscoveryProfilePreview
          profile={{
            ...fallbackDiscoveryProfiles[0],
            internal_label: 'Private CMS label must stay private',
            slug: 'private-cms-slug',
            display_name: 'Avery'
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /avery, 30-ish/i })).toBeInTheDocument();
    expect(screen.getAllByText('Oakland')).not.toHaveLength(0);
    expect(screen.queryByText(/private cms label/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/private-cms-slug/i)).not.toBeInTheDocument();
  });

  it('targets the Jared profile photo bucket path helper without uploading in demo mode', async () => {
    const path = getDiscoveryProfilePhotoStoragePath('profile-123', 'Jared Portrait.PNG', 12345);
    const file = new File(['photo'], 'Jared Portrait.PNG', { type: 'image/png' });
    const result = await uploadDiscoveryProfilePhoto(path, file, { demoMode: true });

    expect(DISCOVERY_PROFILE_PHOTOS_BUCKET).toBe('discovery-profile-photos');
    expect(path).toBe('profile-123/12345.png');
    expect(result.demoMode).toBe(true);
    expect(result.error).toBeNull();
  });

  it('selects and orders device photos before creating a profile and retries a failed upload', async () => {
    const upload = vi.spyOn(photoStorage, 'uploadDiscoveryProfilePhoto');
    const uploaded = (name: string) => ({
      data: { path: name, publicUrl: '/photos/' + name },
      error: null,
      demoMode: false
    });
    upload
      .mockResolvedValueOnce(uploaded('b.jpg'))
      .mockResolvedValueOnce({ data: null, error: new Error(), demoMode: false })
      .mockResolvedValueOnce(uploaded('a.jpg'));
    URL.createObjectURL = vi.fn((file: File) => 'blob:' + file.name);
    URL.revokeObjectURL = vi.fn();
    const submit = vi.fn().mockResolvedValue(undefined);
    const { container } = render(<DiscoveryProfileForm profile={null} onSubmit={submit} />);
    expect(container.querySelector('input[type=url]')).toBeNull();
    const files = ['a.jpg', 'b.jpg', 'c.jpg'].map(
      (name) => new File(['photo'], name, { type: 'image/jpeg' })
    );
    fireEvent.change(screen.getByLabelText('Add photos'), { target: { files } });
    fireEvent.click(screen.getByRole('button', { name: 'Move photo 2 earlier' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo 3' }));
    expect(upload).not.toHaveBeenCalled();
    const form = container.querySelector('form')!;
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t upload');
    expect(submit).not.toHaveBeenCalled();
    fireEvent.submit(form);
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(upload.mock.calls.map((call) => call[1].name)).toEqual(['b.jpg', 'a.jpg', 'a.jpg']);
    expect(submit.mock.calls[0][0].image_urls).toEqual(['/photos/b.jpg', '/photos/a.jpg']);
    expect(upload.mock.calls[0][0]).toMatch(new RegExp('^' + submit.mock.calls[0][0].id + '/'));
  });

  it('keeps profile form active and archived states mutually consistent before submit', async () => {
    const submittedInputs: Array<DiscoveryProfileInsert | DiscoveryProfileUpdate> = [];
    const onSubmit = vi.fn(async (input: DiscoveryProfileInsert | DiscoveryProfileUpdate) => {
      submittedInputs.push(input);
    });

    render(
      <MemoryRouter>
        <DiscoveryProfileForm
          onSubmit={onSubmit}
          profile={{ ...fallbackDiscoveryProfiles[0], active: true, archived: false }}
        />
      </MemoryRouter>
    );

    const activeToggle = screen.getByLabelText(/active in deck/i);
    const archivedToggle = screen.getByLabelText(/archived/i);

    expect(activeToggle).toBeChecked();
    expect(archivedToggle).not.toBeChecked();

    fireEvent.click(archivedToggle);
    expect(activeToggle).not.toBeChecked();
    expect(archivedToggle).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(submittedInputs[0]).toEqual(expect.objectContaining({ active: false, archived: true }));

    fireEvent.click(activeToggle);
    expect(activeToggle).toBeChecked();
    expect(archivedToggle).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(submittedInputs[1]).toEqual(expect.objectContaining({ active: true, archived: false }));
  });

  it('reports unavailable safely for Jared profile creates without Supabase', async () => {
    const result = await createDiscoveryProfile({
      slug: 'safe-unavailable-profile',
      internal_label: 'Safe unavailable profile',
      display_name: 'Jared',
      age_label: '30-ish',
      location: 'Oakland',
      bio: 'Safe unavailable path.',
      prompts: [],
      tags: [],
      image_urls: [],
      sort_order: 999,
      demo_eligible: false,
      active: false,
      archived: false
    });

    expect(result.demoMode).toBe(false);
    expect(result.data).toBeNull();
    expect(result.error?.message).toMatch(/supabase/i);
  });

  it('short-circuits Jared match-back and notes in demo/unavailable modes', async () => {
    const matchResult = await matchRelationshipBack('relationship-id', { demoMode: true });
    const noteResult = await addOperatorNote('relationship-id', 'Remember the coffee context.');

    expect(matchResult.demoMode).toBe(true);
    expect(matchResult.error).toBeNull();
    expect(matchResult.data).toEqual({ relationship: null, conversation: null });
    expect(noteResult.demoMode).toBe(false);
    expect(noteResult.error?.message).toMatch(/supabase is not configured/i);
  });

  it('keeps pending message threads non-interactive and shows required empty copy', () => {
    const pendingRelationship = createRelationship({ status: 'pending' });
    const conversation = createConversation();

    render(
      <ChatThread
        conversation={{
          conversation,
          relationship: pendingRelationship,
          userProfile: null,
          latestMessage: null,
          unreadCount: 0
        }}
        currentUserId="user-id"
        disabledReason="Messaging opens only after You and Jared matched."
        messages={[]}
        onRefresh={() => undefined}
        onSend={async () => undefined}
        statusText="Messaging opens only after You and Jared matched."
      />
    );

    expect(screen.getAllByText(/start the conversation/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/you and jared matched/i).length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText('Send a message...')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('allows matched open conversation helpers and rejects duplicate-prone mismatches', async () => {
    const relationship = createRelationship();
    const conversation = createConversation();

    expect(isMatchedOpenConversation(relationship, conversation)).toBe(true);
    expect(isMatchedOpenConversation(createRelationship({ status: 'pending' }), conversation)).toBe(
      false
    );
    expect(
      isMatchedOpenConversation(relationship, createConversation({ status: 'archived' }))
    ).toBe(false);
    expect(
      isMatchedOpenConversation(
        relationship,
        createConversation({ relationship_id: 'different-relationship' })
      )
    ).toBe(false);

    const demoResult = await sendMessage(conversation.id, 'user-id', '  Hi Jared  ', {
      demoMode: true
    });
    expect(demoResult.demoMode).toBe(true);
    expect(demoResult.error).toBeNull();
  });

  it('aligns Jared replies opposite matched user messages', () => {
    const relationship = createRelationship();
    const conversation = createConversation();

    render(
      <ChatThread
        conversation={{
          conversation,
          relationship,
          userProfile: createInboundContext().userProfile,
          latestMessage: null,
          unreadCount: 0
        }}
        currentUserId="operator-user-id"
        disabledReason="Jared replies only when matched and open."
        messages={[
          createMessage(),
          createMessage({
            id: 'operator-message-id',
            sender_id: 'operator-user-id',
            body: 'Hi Ari'
          })
        ]}
        onRefresh={() => undefined}
        onSend={async () => undefined}
        statusText="Live updates are on for this conversation."
      />
    );

    expect(screen.getByText('Ari', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Send a message...')).toBeEnabled();
  });

  it('evaluates Jared-visible profile completion without exposing it to normal screens', () => {
    expect(
      isProfileCompleteForOperator({
        id: 'profile-id',
        user_id: 'user-id',
        email: null,
        role: 'user',
        display_name: 'Ari',
        city: 'Oakland',
        bio: null,
        looking_for: null,
        good_first_date: null,
        social_link: null,
        photo_urls: [],
        terms_version: profiles.TERMS_VERSION,
        age_confirmed: true,
        onboarding_completed_at: null,
        created_at: '2026-06-12T00:00:00.000Z',
        updated_at: '2026-06-12T00:00:00.000Z'
      })
    ).toBe(true);
    expect(isProfileCompleteForOperator(null)).toBe(false);
  });

  function signedIn(role: 'operator' | 'user', complete = true) {
    const client = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'user-id' } } }),
        onAuthStateChange: (callback: (event: string, session: object) => void) => {
          callback('INITIAL_SESSION', { user: { id: 'user-id' } });
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }
      }
    };
    vi.spyOn(backend, 'getSupabase').mockReturnValue({
      available: true,
      url: '',
      client: client as unknown as import('@supabase/supabase-js').SupabaseClient
    });
    vi.spyOn(profiles, 'fetchOwnProfile').mockResolvedValue({
      ...createInboundContext().userProfile!,
      role,
      onboarding_completed_at: complete ? '2026-01-01' : null
    });
  }

  it('requires profile setup before discovery for a new member', async () => {
    signedIn('user', false);
    render(<RouterProvider router={createTestRouter(['/swipe'])} />);
    expect(await screen.findByRole('heading', { name: 'Create your profile' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('asks existing accounts to accept the published terms before opening discovery', async () => {
    signedIn('user');
    vi.spyOn(discovery, 'listActiveDiscoveryProfiles').mockResolvedValue(fallbackDiscoveryProfiles);
    const profile = {
      ...createInboundContext().userProfile!,
      onboarding_completed_at: '2026-01-01'
    };
    vi.mocked(profiles.fetchOwnProfile)
      .mockResolvedValueOnce({ ...profile, terms_version: null })
      .mockResolvedValue(profile);
    const accept = vi.spyOn(profiles, 'acceptCurrentTerms').mockResolvedValue(undefined);
    render(<RouterProvider router={createTestRouter(['/swipe'])} />);
    const agree = await screen.findByRole('button', { name: 'Agree and continue' });
    expect(screen.queryByRole('button', { name: 'Like' })).not.toBeInTheDocument();
    fireEvent.click(agree);
    await screen.findByRole('button', { name: 'Like' });
    expect(accept).toHaveBeenCalledWith(profile.user_id);
  });

  it('edits a registered profile from Settings and discards a cancelled draft', async () => {
    signedIn('user');
    let profile = {
      ...createInboundContext().userProfile!,
      onboarding_completed_at: '2026-01-01',
      photo_urls: ['/a.jpg', '/b.jpg']
    };
    vi.mocked(profiles.fetchOwnProfile).mockImplementation(async () => profile);
    const save = vi.spyOn(profiles, 'updateOwnProfile').mockImplementation(async (changes) => {
      profile = {
        ...profile,
        city: changes.city ?? profile.city,
        photo_urls: changes.photo_urls ?? profile.photo_urls
      };
      return { data: profile, error: null, demoMode: false };
    });
    render(<RouterProvider router={createTestRouter(['/settings'])} />);
    const open = async () => {
      const link = await screen.findByRole('link', { name: 'Edit profile' });
      await act(async () => {
        fireEvent.click(link);
      });
    };
    await open();
    expect(await screen.findByLabelText('Display name')).toHaveValue('Ari');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Berkeley' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(save).not.toHaveBeenCalled();
    await open();
    expect(await screen.findByLabelText('City')).toHaveValue('Oakland');
    fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Alameda' } });
    fireEvent.click(screen.getByRole('button', { name: 'Make photo 2 the cover' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
    expect(save.mock.calls[0][0]).not.toHaveProperty('onboarding_completed_at');
    await open();
    expect(await screen.findByLabelText('City')).toHaveValue('Alameda');
    expect(await screen.findByRole('img', { name: 'Saved photo 1' })).toHaveAttribute(
      'src',
      '/b.jpg'
    );
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  it('keeps the demo private and submits a real swipe for a member', async () => {
    signedIn('user');
    vi.spyOn(discovery, 'listActiveDiscoveryProfiles').mockResolvedValue(fallbackDiscoveryProfiles);
    const write = vi
      .spyOn(swipes, 'recordSwipe')
      .mockResolvedValue({ data: null, demoMode: false, error: null });
    render(<RouterProvider router={createTestRouter(['/operator/demo'])} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Like' }));
    expect(await screen.findByText('Like sent')).toBeInTheDocument();
    expect(write).toHaveBeenCalledWith(fallbackDiscoveryProfiles[0].id, 'right');
    expect(screen.queryByRole('button', { name: 'End demo' })).not.toBeInTheDocument();
  });

  it('shows the same deck in operator demo mode without account navigation or swipe writes', async () => {
    signedIn('operator');
    vi.spyOn(discovery, 'listAllDiscoveryProfilesForOperator').mockResolvedValue(
      fallbackDiscoveryProfiles
    );
    const write = vi.spyOn(swipes, 'recordSwipe');
    render(<RouterProvider router={createTestRouter(['/operator/demo'])} />);
    expect(await screen.findByRole('heading', { name: 'Ideal first date' })).toBeInTheDocument();
    expect(screen.queryByText('Read the profile')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Like' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pass' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End demo' })).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('shows all photos inline and starts the next profile at the top', () => {
    const write = vi.spyOn(swipes, 'recordSwipe');
    const cards = fallbackDiscoveryProfiles.slice(0, 2).map((profile, index) => ({
      ...profile,
      image_urls: [`/${index}-cover.jpg`, `/${index}-portrait.jpg`]
    }));
    render(
      <MemoryRouter>
        <SwipeDeck profiles={cards} demo />
      </MemoryRouter>
    );
    const region = screen.getByRole('region', { name: "Jared's profile" });
    expect(screen.getAllByRole('img').map((img) => img.getAttribute('src'))).toEqual([
      '/0-cover.jpg',
      '/0-portrait.jpg'
    ]);
    fireEvent.scroll(region, { target: { scrollTop: 240 } });
    expect(screen.getByText(cards[0].bio)).toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pass' }));
    expect(screen.getAllByRole('img')[0]).toHaveAttribute('src', '/1-cover.jpg');
    expect(screen.getByRole('region', { name: "Jared's profile" }).scrollTop).toBe(0);
    expect(write).not.toHaveBeenCalled();
  });

  it('retains the card if a real swipe fails', async () => {
    vi.spyOn(swipes, 'recordSwipe').mockResolvedValue({
      data: null,
      error: new Error('provider detail'),
      demoMode: false
    });
    render(
      <MemoryRouter>
        <SwipeDeck profiles={[fallbackDiscoveryProfiles[0]]} />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Like' }));
    expect(await screen.findByText(/couldn’t save your choice/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Like' })).toBeEnabled();
    expect(screen.queryByText(/provider detail/)).not.toBeInTheDocument();
  });
});
