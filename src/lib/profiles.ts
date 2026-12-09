import { createUnavailableMutationResult, isDemoModeEnabled } from './demoMode';
import { getSupabase } from './supabase';
import type { DemoAwareOptions, MutationResult, Profile, ProfileUpdate } from '../types';

export const TERMS_VERSION = '2026-12-08';

export async function acceptCurrentTerms(userId: string) {
  const backend = getSupabase();
  if (!backend.available) throw new Error('Account unavailable');
  const { error } = await backend.client
    .from('profiles')
    .update({ terms_version: TERMS_VERSION })
    .eq('user_id', userId)
    .select('user_id')
    .single();
  if (error) throw error;
}

export type OwnProfileUpsert = Omit<ProfileUpdate, 'role'> & {
  user_id: string;
  email: string | null;
};

export async function fetchOwnProfile(): Promise<Profile | null> {
  const supabase = getSupabase();

  if (!supabase.available) {
    return null;
  }

  const user = await supabase.client.auth.getUser();
  const userId = user.data.user?.id;

  if (!userId) {
    return null;
  }

  const { data, error } = await supabase.client
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

export async function upsertOwnProfile(
  input: OwnProfileUpsert,
  options?: DemoAwareOptions
): Promise<MutationResult<Profile>> {
  if (isDemoModeEnabled(options)) {
    return { data: null, error: null, demoMode: true };
  }

  const supabase = getSupabase();

  if (!supabase.available) {
    return createUnavailableMutationResult(supabase.reason);
  }

  const { data, error } = await supabase.client
    .from('profiles')
    .upsert({ ...input, role: 'user' }, { onConflict: 'user_id' })
    .select('*')
    .single();

  return { data, error, demoMode: false };
}

export async function updateOwnProfile(
  input: ProfileUpdate,
  options?: DemoAwareOptions & { original?: Pick<Profile, 'user_id' | 'updated_at'> }
): Promise<MutationResult<Profile>> {
  if (isDemoModeEnabled(options)) {
    return { data: null, error: null, demoMode: true };
  }

  const supabase = getSupabase();

  if (!supabase.available) {
    return createUnavailableMutationResult(supabase.reason);
  }

  const user = await supabase.client.auth.getUser();
  const userId = user.data.user?.id;

  if (!userId || (options?.original && options.original.user_id !== userId)) {
    return createUnavailableMutationResult('Sign in before updating your profile.');
  }

  let query = supabase.client
    .from('profiles')
    .update(input)
    .eq('user_id', userId)
    .eq('role', 'user');
  if (options?.original) query = query.eq('updated_at', options.original.updated_at);
  const { data, error } = await query.select('*').single();

  return { data, error, demoMode: false };
}
