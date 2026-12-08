import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '../types';

export const maxProfilePhotos = 6;
const extensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};
export const acceptedPhotoTypes = Object.keys(extensions).join(',');
const bucket = 'member-photos';

export function validatePhotoSelection(files: File[], total: number) {
  if (total > maxProfilePhotos) return 'Choose up to six photos for your profile.';
  if (files.some((file) => !extensions[file.type])) return 'Choose a JPG, PNG, or WebP photo.';
  if (files.some((file) => !file.size || file.size > 10 * 1024 * 1024))
    return 'Choose a photo between 1 byte and 10 MB.';
  return '';
}

export async function uploadMemberPhotos(client: SupabaseClient, userId: string, files: File[]) {
  const store = client.storage.from(bucket);
  const uploaded: string[] = [];
  try {
    for (const file of files) {
      const path = `${userId}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const { error } = await store.upload(path, file, { contentType: file.type });
      if (error) throw error;
      uploaded.push(path);
    }
    return uploaded;
  } catch (error) {
    await removeMemberPhotos(client, uploaded);
    throw error;
  }
}

export async function removeMemberPhotos(client: SupabaseClient, paths: string[]) {
  if (paths.length) await client.storage.from(bucket).remove(paths);
}

export async function getMemberPhotoPreviews(client: SupabaseClient, profiles: Profile[]) {
  // Legacy profiles may contain display URLs directly. Sign only each member's own keys.
  const previews = new Map<string, string>();
  const paths: string[] = [];
  for (const profile of profiles) {
    for (const path of profile.photo_urls) {
      if (path.startsWith(profile.user_id + '/')) paths.push(path);
      else if (/^(https?:\/\/|\/(?!\/))/i.test(path)) previews.set(path, path);
    }
  }
  if (!paths.length) return previews;
  const { data } = await client.storage.from(bucket).createSignedUrls(paths, 3600);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) previews.set(item.path, item.signedUrl);
  }
  return previews;
}

export async function resolveMemberPhotos(client: SupabaseClient, profiles: Profile[]) {
  const previews = await getMemberPhotoPreviews(client, profiles);
  return profiles.map((profile) => ({
    ...profile,
    photo_urls: profile.photo_urls.flatMap((path) => {
      const url = previews.get(path);
      if (url !== path && !path.startsWith(profile.user_id + '/')) return [];
      return url ? [url] : [];
    })
  }));
}
