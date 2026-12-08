import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  getDiscoveryProfilePhotoStoragePath,
  uploadDiscoveryProfilePhoto
} from '../../lib/storage';
import { DiscoveryProfilePreview } from './DiscoveryProfilePreview';
import { PhotoUploader } from './PhotoUploader';
import type {
  DiscoveryProfile,
  DiscoveryProfileInsert,
  DiscoveryProfileUpdate,
  Json
} from '../../types';

type PromptRow = {
  prompt: string;
  answer: string;
};

type DiscoveryProfileFormValues = {
  slug: string;
  internal_label: string;
  display_name: string;
  age_label: string;
  location: string;
  bio: string;
  prompts: PromptRow[];
  tags: string[];
  image_urls: string[];
  sort_order: number;
  demo_eligible: boolean;
  active: boolean;
  archived: boolean;
};

type DiscoveryProfileFormProps = {
  profile: DiscoveryProfile | null;
  onSubmit: (input: DiscoveryProfileInsert | DiscoveryProfileUpdate) => Promise<void>;
};

const DEFAULT_PROMPT: PromptRow = { prompt: '', answer: '' };

export function DiscoveryProfileForm({ profile, onSubmit }: DiscoveryProfileFormProps) {
  const [values, setValues] = useState<DiscoveryProfileFormValues>(() =>
    createInitialValues(profile)
  );
  const [tagText, setTagText] = useState(() => values.tags.join(', '));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [profileId] = useState(() => profile?.id ?? crypto.randomUUID());
  const pending = useRef(new Map<string, { file: File; uploadedUrl?: string }>());
  useEffect(() => {
    const photos = pending.current;
    return () => {
      for (const url of photos.keys()) URL.revokeObjectURL(url);
      photos.clear();
    };
  }, []);

  const previewProfile = useMemo<DiscoveryProfile>(
    () => ({
      id: profile?.id ?? 'preview-profile',
      slug: values.slug,
      internal_label: values.internal_label,
      display_name: values.display_name,
      age_label: values.age_label,
      location: values.location,
      bio: values.bio,
      prompts: serializePrompts(values.prompts),
      tags: values.tags,
      image_urls: values.image_urls,
      sort_order: values.sort_order,
      demo_eligible: values.demo_eligible,
      active: values.active,
      archived: values.archived,
      created_at: profile?.created_at ?? new Date(0).toISOString(),
      updated_at: profile?.updated_at ?? new Date(0).toISOString()
    }),
    [profile, values]
  );

  function updateValue<Key extends keyof DiscoveryProfileFormValues>(
    key: Key,
    value: DiscoveryProfileFormValues[Key]
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function updatePrompt(index: number, key: keyof PromptRow, value: string) {
    updateValue(
      'prompts',
      values.prompts.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row))
    );
  }

  function selectPhotos(files: File[]) {
    if (files.some((file) => !file.size || !file.type.startsWith('image/'))) {
      setSaveError('Choose an image from your device.');
      return;
    }
    setSaveError('');
    const previews = files.map((file) => {
      const url = URL.createObjectURL(file);
      pending.current.set(url, { file });
      return url;
    });
    updateValue('image_urls', [...values.image_urls, ...previews]);
  }

  function removeImage(index: number) {
    const url = values.image_urls[index];
    if (pending.current.delete(url)) URL.revokeObjectURL(url);
    updateValue(
      'image_urls',
      values.image_urls.filter((_, i) => i !== index)
    );
  }

  function moveImageUrl(fromIndex: number, toIndex: number) {
    if (toIndex < 0 || toIndex >= values.image_urls.length) {
      return;
    }

    const nextUrls = [...values.image_urls];
    const [url] = nextUrls.splice(fromIndex, 1);
    nextUrls.splice(toIndex, 0, url);
    updateValue('image_urls', nextUrls);
  }

  function syncTags(nextTagText: string) {
    setTagText(nextTagText);
    updateValue(
      'tags',
      nextTagText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)
    );
  }

  function setActive(checked: boolean) {
    setValues((current) => ({
      ...current,
      active: checked,
      archived: checked ? false : current.archived
    }));
  }

  function setArchived(checked: boolean) {
    setValues((current) => ({
      ...current,
      active: checked ? false : current.active,
      archived: checked
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaveError('');

    try {
      const imageUrls: string[] = [];
      for (const preview of values.image_urls) {
        const photo = pending.current.get(preview);
        if (!photo) {
          imageUrls.push(preview);
          continue;
        }
        if (!photo.uploadedUrl) {
          const path = getDiscoveryProfilePhotoStoragePath(profileId, photo.file.name);
          const result = await uploadDiscoveryProfilePhoto(path, photo.file);
          if (!result.data?.publicUrl || result.error) {
            setSaveError('Couldn’t upload your photo. Tap Save profile to try again.');
            return;
          }
          photo.uploadedUrl = result.data.publicUrl;
        }
        imageUrls.push(photo.uploadedUrl);
      }
      await onSubmit({
        ...serializeValues(values),
        ...(!profile && { id: profileId }),
        image_urls: imageUrls
      });
    } catch {
      setSaveError('Couldn’t save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <form onSubmit={(event) => void handleSubmit(event)}>
        <fieldset className="min-w-0 space-y-5" disabled={saving}>
          <section className="rounded-app border border-white/80 bg-white/84 p-5 shadow-card backdrop-blur-xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
              Profile details
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <Field label="Internal label">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('internal_label', event.target.value)}
                  required
                  value={values.internal_label}
                />
              </Field>
              <Field label="Slug">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('slug', event.target.value)}
                  required
                  value={values.slug}
                />
              </Field>
              <Field label="Display name">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('display_name', event.target.value)}
                  value={values.display_name}
                />
              </Field>
              <Field label="Age label">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('age_label', event.target.value)}
                  value={values.age_label}
                />
              </Field>
              <Field label="Location">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('location', event.target.value)}
                  value={values.location}
                />
              </Field>
              <Field label="Sort order">
                <input
                  className={singleLineFieldClassName}
                  onChange={(event) => updateValue('sort_order', Number(event.target.value))}
                  type="number"
                  value={values.sort_order}
                />
              </Field>
            </div>
            <Field label="Bio">
              <textarea
                className={`${fieldClassName} min-h-32`}
                onChange={(event) => updateValue('bio', event.target.value)}
                required
                value={values.bio}
              />
            </Field>
            <Field label="Tags">
              <input
                className={singleLineFieldClassName}
                onChange={(event) => syncTags(event.target.value)}
                placeholder="Dinner, Oakland, movies"
                value={tagText}
              />
            </Field>
            <div className="mt-5 flex flex-wrap gap-3">
              <Toggle checked={values.active} label="Active in deck" onChange={setActive} />
              <Toggle
                checked={values.demo_eligible}
                label="Demo eligible"
                onChange={(checked) => updateValue('demo_eligible', checked)}
              />
              <Toggle checked={values.archived} label="Archived" onChange={setArchived} />
            </div>
          </section>

          <section className="rounded-app border border-white/80 bg-white/84 p-5 shadow-card backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
                  Prompts
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold leading-none tracking-[-0.04em] text-merlot-900">
                  Repeatable question and answer rows.
                </h2>
              </div>
              <button
                className="rounded-full border border-blush-100 bg-cream-50/80 px-4 py-2 text-sm font-extrabold text-merlot-900"
                onClick={() => updateValue('prompts', [...values.prompts, DEFAULT_PROMPT])}
                type="button"
              >
                Add prompt
              </button>
            </div>
            <div className="mt-5 space-y-4">
              {values.prompts.map((row, index) => (
                <div className="rounded-3xl border border-blush-100 bg-cream-50/80 p-4" key={index}>
                  <Field label={`Prompt ${index + 1}`}>
                    <input
                      className={singleLineFieldClassName}
                      onChange={(event) => updatePrompt(index, 'prompt', event.target.value)}
                      value={row.prompt}
                    />
                  </Field>
                  <Field label="Answer">
                    <textarea
                      className={`${fieldClassName} min-h-24`}
                      onChange={(event) => updatePrompt(index, 'answer', event.target.value)}
                      value={row.answer}
                    />
                  </Field>
                  <button
                    className="text-sm font-extrabold text-blush-600"
                    onClick={() =>
                      updateValue(
                        'prompts',
                        values.prompts.filter((_, rowIndex) => rowIndex !== index)
                      )
                    }
                    type="button"
                  >
                    Remove prompt
                  </button>
                </div>
              ))}
            </div>
          </section>

          <PhotoUploader
            imageUrls={values.image_urls}
            onSelect={selectPhotos}
            onMove={moveImageUrl}
            onRemove={removeImage}
          />
          {saveError && (
            <p role="alert" className="text-sm font-semibold text-merlot-900">
              {saveError}
            </p>
          )}

          <button
            className="w-full rounded-full bg-blush-500 px-5 py-3 text-sm font-extrabold text-cream-50 shadow-glow"
            disabled={saving}
            type="submit"
          >
            {saving ? 'Saving profile…' : 'Save profile'}
          </button>
        </fieldset>
      </form>

      <div className="xl:sticky xl:top-6 xl:self-start">
        <ProfilePreviewSurface profile={previewProfile} />
      </div>
    </div>
  );
}

function ProfilePreviewSurface({ profile }: { profile: DiscoveryProfile }) {
  return (
    <section className="rounded-app border border-white/80 bg-white/84 p-4 shadow-card backdrop-blur-xl">
      <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.24em] text-blush-600">
        Live normal-card preview
      </p>
      <div className="scale-[0.92] origin-top">
        <DiscoveryProfilePreview profile={profile} />
      </div>
    </section>
  );
}

function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="mt-4 text-sm font-extrabold text-ink-600">
      <p>{label}</p>
      <span className="mt-2 block">{children}</span>
    </div>
  );
}

function Toggle({
  checked,
  label,
  onChange
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="inline-flex items-center gap-2 rounded-full border border-blush-100 bg-cream-50/80 px-4 py-2 text-sm font-extrabold text-ink-600">
      <input
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      {label}
    </label>
  );
}

function createInitialValues(profile: DiscoveryProfile | null): DiscoveryProfileFormValues {
  return {
    slug: profile?.slug ?? '',
    internal_label: profile?.internal_label ?? '',
    display_name: profile?.display_name ?? 'Jared',
    age_label: profile?.age_label ?? '30-ish',
    location: profile?.location ?? 'Oakland',
    bio: profile?.bio ?? '',
    prompts: parsePrompts(profile?.prompts),
    tags: profile?.tags ?? [],
    image_urls: profile?.image_urls ?? [],
    sort_order: profile?.sort_order ?? 100,
    demo_eligible: profile?.demo_eligible ?? false,
    active: profile?.active ?? false,
    archived: profile?.archived ?? false
  };
}

function parsePrompts(prompts: Json | undefined): PromptRow[] {
  if (!Array.isArray(prompts)) {
    return [DEFAULT_PROMPT];
  }

  const rows = prompts.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return [];
    }

    return [{ prompt: String(item.prompt ?? ''), answer: String(item.answer ?? '') }];
  });

  return rows.length ? rows : [DEFAULT_PROMPT];
}

function serializeValues(values: DiscoveryProfileFormValues): DiscoveryProfileInsert {
  return {
    ...values,
    prompts: serializePrompts(values.prompts)
  };
}

function serializePrompts(prompts: PromptRow[]): Json {
  return prompts.filter((row) => row.prompt.trim() || row.answer.trim());
}

const fieldClassName =
  'w-full border border-blush-100 bg-cream-50/80 px-4 py-3 text-sm font-semibold text-ink-900 outline-none focus:border-blush-500';

const singleLineFieldClassName = fieldClassName + ' rounded-full';
