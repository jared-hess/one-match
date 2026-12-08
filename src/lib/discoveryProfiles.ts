import {
  createDemoMutationResult,
  createUnavailableMutationResult,
  isDemoModeEnabled
} from './demoMode';
import { getSupabase } from './supabase';
import { fallbackDiscoveryProfiles } from '../data/discoveryProfiles';
import type {
  DemoAwareOptions,
  DiscoveryProfile,
  DiscoveryProfileInsert,
  DiscoveryProfileUpdate,
  MutationResult
} from '../types';

export type DiscoveryProfileSortMove = 'up' | 'down';

export async function listActiveDiscoveryProfiles(): Promise<DiscoveryProfile[]> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return fallbackDiscoveryProfiles;
  }

  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .select('*')
    .eq('active', true)
    .eq('archived', false)
    .order('sort_order', { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function getVisibleDiscoveryProfile(
  idOrSlug: string
): Promise<DiscoveryProfile | null> {
  const profiles = await listActiveDiscoveryProfiles();

  return profiles.find((profile) => profile.id === idOrSlug || profile.slug === idOrSlug) ?? null;
}

export async function listAllDiscoveryProfilesForOperator(): Promise<DiscoveryProfile[]> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return [];
  }

  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function getDiscoveryProfileForOperator(id: string): Promise<DiscoveryProfile | null> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return (
      fallbackDiscoveryProfiles.find((profile) => profile.id === id || profile.slug === id) ?? null
    );
  }

  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function createDiscoveryProfile(
  input: DiscoveryProfileInsert,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  if (isDemoModeEnabled(options)) {
    return createDemoMutationResult<DiscoveryProfile>(null);
  }

  const supabase = getSupabase();

  if (!supabase.available) {
    return createUnavailableMutationResult(supabase.reason);
  }

  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .insert(input)
    .select('*')
    .single();

  return { data, error, demoMode: false };
}

export async function updateDiscoveryProfile(
  id: string,
  input: DiscoveryProfileUpdate,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  if (isDemoModeEnabled(options)) {
    return createDemoMutationResult<DiscoveryProfile>(null);
  }

  const supabase = getSupabase();

  if (!supabase.available) {
    return createUnavailableMutationResult(supabase.reason);
  }
  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();

  return { data, error, demoMode: false };
}

export async function archiveDiscoveryProfile(
  id: string,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  if (isDemoModeEnabled(options)) {
    return createDemoMutationResult<DiscoveryProfile>(null);
  }

  const supabase = getSupabase();

  if (!supabase.available) {
    return createUnavailableMutationResult(supabase.reason);
  }
  const { data, error } = await supabase.client
    .from('discovery_profiles')
    .update({ active: false, archived: true })
    .eq('id', id)
    .select('*')
    .single();

  return { data, error, demoMode: false };
}

export async function reorderDiscoveryProfilePhotos(
  profile: DiscoveryProfile,
  fromIndex: number,
  toIndex: number,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  const nextUrls = moveArrayItem(profile.image_urls, fromIndex, toIndex);

  return updateDiscoveryProfile(profile.id, { image_urls: nextUrls }, options);
}

export async function removeDiscoveryProfilePhoto(
  profile: DiscoveryProfile,
  imageUrl: string,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  return updateDiscoveryProfile(
    profile.id,
    { image_urls: profile.image_urls.filter((url) => url !== imageUrl) },
    options
  );
}

export async function updateDiscoveryProfileSortOrder(
  profiles: DiscoveryProfile[],
  profileId: string,
  move: DiscoveryProfileSortMove,
  options?: DemoAwareOptions
): Promise<MutationResult<DiscoveryProfile>> {
  const currentIndex = profiles.findIndex((profile) => profile.id === profileId);
  const targetIndex = move === 'up' ? currentIndex - 1 : currentIndex + 1;

  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= profiles.length) {
    return { data: profiles[currentIndex] ?? null, error: null, demoMode: false };
  }

  const reordered = moveArrayItem(profiles, currentIndex, targetIndex);
  const movedProfile = reordered[targetIndex];
  const previousSortOrder = profiles[currentIndex].sort_order;
  const targetSortOrder = profiles[targetIndex].sort_order;

  await updateDiscoveryProfile(
    profiles[targetIndex].id,
    { sort_order: previousSortOrder },
    options
  );
  return updateDiscoveryProfile(movedProfile.id, { sort_order: targetSortOrder }, options);
}

function moveArrayItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items;
  }

  const nextItems = [...items];
  const [item] = nextItems.splice(fromIndex, 1);
  nextItems.splice(toIndex, 0, item);

  return nextItems;
}
