import { useEffect, useState, type FormEvent } from 'react';
import { TERMS_VERSION, updateOwnProfile, upsertOwnProfile } from '../../lib/profiles';
import { getSupabase } from '../../lib/supabase';
import {
  getMemberPhotoPreviews,
  uploadMemberPhotos,
  removeMemberPhotos
} from '../../lib/memberPhotos';
import { ProfilePhotoPicker } from './ProfilePhotoPicker';
import type { Profile } from '../../types';

type FormState = {
  display_name: string;
  age_confirmed: boolean;
  city: string;
  bio: string;
  looking_for: string;
  good_first_date: string;
  social_link: string;
};

export function ProfileForm({
  profile,
  onCancel,
  onComplete
}: {
  profile: Profile | null;
  onCancel?: () => void;
  onComplete: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => ({
    display_name: profile?.display_name ?? '',
    city: profile?.city ?? '',
    age_confirmed: Boolean(onCancel && profile?.age_confirmed),
    bio: profile?.bio ?? '',
    looking_for: profile?.looking_for ?? '',
    good_first_date: profile?.good_first_date ?? '',
    social_link: profile?.social_link ?? ''
  }));
  const editing = Boolean(onCancel);
  const [photos, setPhotos] = useState<(File | string)[]>(() => profile?.photo_urls ?? []);
  const [previews, setPreviews] = useState(new Map<string, string>());
  useEffect(() => {
    if (!profile?.photo_urls.length) return;
    const backend = getSupabase();
    if (!backend.available) return;
    let active = true;
    getMemberPhotoPreviews(backend.client, [profile])
      .then((urls) => {
        if (active) setPreviews(urls);
      })
      .catch(() => {
        /* Keep the saved photo slots available if previews fail. */
      });
    return () => {
      active = false;
    };
  }, [profile]);
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requiredReady = form.display_name.trim() && form.city.trim() && form.age_confirmed;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!requiredReady) {
      setStatus('Display name, 18+ confirmation, and city are required.');
      return;
    }

    setSubmitting(true);
    let failure = 'Your profile could not be saved. Please try again.';
    try {
      const supabase = getSupabase();
      if (!supabase.available) throw new Error();
      const {
        data: { user }
      } = await supabase.client.auth.getUser();
      if (!user || (profile && profile.user_id !== user.id)) {
        setStatus('Sign in again to save your profile.');
        return;
      }
      failure = 'Your photos could not be uploaded. Please try again.';
      const files = photos.filter((photo): photo is File => typeof photo !== 'string');
      setStatus(files.length ? 'Uploading your photos…' : '');
      const uploaded = files.length
        ? await uploadMemberPhotos(supabase.client, user.id, files)
        : [];
      failure = 'Your profile could not be saved. Please try again.';
      setStatus('Saving your profile…');
      let nextUpload = 0;
      const photoUrls = photos.map((photo) =>
        typeof photo === 'string' ? photo : uploaded[nextUpload++]
      );
      const details = {
        display_name: form.display_name.trim(),
        city: form.city.trim(),
        bio: form.bio.trim() || null,
        looking_for: form.looking_for.trim() || null,
        good_first_date: form.good_first_date.trim() || null,
        social_link: form.social_link.trim() || null,
        photo_urls: photoUrls
      };
      const result =
        editing && profile
          ? await updateOwnProfile(details, { original: profile })
          : await upsertOwnProfile({
              ...details,
              user_id: user.id,
              email: user.email ?? null,
              age_confirmed: form.age_confirmed,
              terms_version: TERMS_VERSION,
              onboarding_completed_at: new Date().toISOString()
            });

      if (result.error) {
        // A transport error can arrive after the database committed. Only roll back
        // uploads when the database explicitly rejected the profile.
        if ('code' in result.error && result.error.code)
          await removeMemberPhotos(supabase.client, uploaded);
        if (editing && 'code' in result.error && result.error.code === 'PGRST116')
          failure =
            'Your profile changed since you opened it. Cancel and reopen it to load the latest version.';
        throw result.error;
      }
      const removed =
        profile?.photo_urls.filter(
          (path) => path.startsWith(user.id + '/') && !photoUrls.includes(path)
        ) ?? [];
      // The profile is already saved. A storage cleanup failure must not repeat the edit.
      if (removed.length) await removeMemberPhotos(supabase.client, removed).catch(() => undefined);
      onComplete();
    } catch {
      setStatus(failure);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="member-profile py-4" onSubmit={handleSubmit}>
      <h1 className="font-display text-4xl font-semibold leading-none tracking-[-0.04em] text-merlot-900">
        {editing ? 'Edit profile' : 'Create your profile'}
      </h1>
      {!editing && (
        <p className="mt-4 text-sm leading-6 text-ink-600">
          Add your name and city to get started.
        </p>
      )}
      <fieldset disabled={submitting} className="mt-7 space-y-5">
        <label className="block text-sm font-bold text-ink-900">
          Display name
          <input
            className="mt-2 w-full rounded-xl border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, display_name: event.target.value })}
            required
            value={form.display_name}
          />
        </label>
        <label className="block text-sm font-bold text-ink-900">
          City
          <input
            className="mt-2 w-full rounded-xl border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, city: event.target.value })}
            required
            value={form.city}
          />
        </label>
        {!editing && (
          <label className="flex items-start gap-3 rounded-xl border border-blush-100 bg-white p-4 text-sm font-bold text-ink-900">
            <input
              className="mt-1 h-4 w-4 accent-blush-500"
              checked={form.age_confirmed}
              onChange={(event) => setForm({ ...form, age_confirmed: event.target.checked })}
              required
              type="checkbox"
            />
            <span>
              I confirm I am 18 or older and agree to the{' '}
              <a href="/terms" className="underline">
                Terms of Service
              </a>
              .
            </span>
          </label>
        )}
        <div className="border-y border-blush-100 py-6">
          <ProfilePhotoPicker photos={photos} onChange={setPhotos} previews={previews} />
        </div>
        <label className="block text-sm font-bold text-ink-900">
          Bio (optional)
          <textarea
            className="mt-2 min-h-24 w-full border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, bio: event.target.value })}
            value={form.bio}
          />
        </label>
        <label className="block text-sm font-bold text-ink-900">
          Looking for (optional)
          <input
            className="mt-2 w-full rounded-xl border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, looking_for: event.target.value })}
            value={form.looking_for}
          />
        </label>
        <label className="block text-sm font-bold text-ink-900">
          Ideal first date (optional)
          <input
            className="mt-2 w-full rounded-xl border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, good_first_date: event.target.value })}
            value={form.good_first_date}
          />
        </label>
        <label className="block text-sm font-bold text-ink-900">
          Social link (optional)
          <input
            className="mt-2 w-full rounded-xl border border-blush-100 bg-white px-4 py-3 text-ink-900 outline-none focus:border-blush-500"
            onChange={(event) => setForm({ ...form, social_link: event.target.value })}
            value={form.social_link}
          />
        </label>
      </fieldset>
      <button
        className="mt-6 w-full rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow disabled:cursor-not-allowed disabled:bg-blush-100"
        disabled={!requiredReady || submitting}
        type="submit"
      >
        {submitting ? 'Saving…' : editing ? 'Save changes' : 'Save profile'}
      </button>
      {onCancel && (
        <button
          type="button"
          className="mt-2 min-h-11 w-full text-sm font-bold text-merlot-900"
          disabled={submitting}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}
      <p className="mt-4 text-sm leading-6 text-ink-600" role="status">
        {status}
      </p>
    </form>
  );
}
