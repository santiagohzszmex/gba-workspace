import { supabase } from '../supabaseClient';
import { isWorkspaceProfile, readOnboarding, writeOnboarding } from './onboardingModel.mjs';

const queuedProfiles = new Map();
const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

export function queueWorkspaceProfile(userId, profile) {
  if (!userId || !isWorkspaceProfile(profile)) return;
  queuedProfiles.set(userId, profile);
  writeOnboarding(storage(), userId, { profile, done: true, pendingSync: true });
}

export function pendingWorkspaceProfile(userId) {
  const saved = readOnboarding(storage(), userId);
  return queuedProfiles.get(userId) || (saved?.pendingSync ? saved.profile : '');
}

export async function syncWorkspaceProfile(userId, signal) {
  const pending = pendingWorkspaceProfile(userId);
  const table = supabase.from('workspace_account_profiles');
  const query = pending
    ? table.upsert({ user_id: userId, profile: pending }, { onConflict: 'user_id' }).select('profile').single()
    : table.select('profile').eq('user_id', userId).maybeSingle();
  const { data, error } = await query.abortSignal(signal);
  if (error) throw error;
  const profile = isWorkspaceProfile(data?.profile) ? data.profile : '';
  if (pending && pending === profile && pendingWorkspaceProfile(userId) === pending) {
    queuedProfiles.delete(userId);
    writeOnboarding(storage(), userId, { profile, done: true });
  }
  return profile;
}
