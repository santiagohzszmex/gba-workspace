import { supabase } from '../supabaseClient';
import { isWorkspaceProfile, readOnboarding, workspaceArtistChoices, workspacePersonalProfiles, writeOnboarding } from './onboardingModel.mjs';

const queuedProfiles = new Map();
const profileFields = 'profile,personal_profiles,artist_discipline,artist_goal';
const storage = () => {
  try { return window.localStorage; } catch { return null; }
};

export function queueWorkspaceProfile(userId, profile, artist, preservePrimary = false) {
  if (!userId || !isWorkspaceProfile(profile)) return;
  const previous = pendingWorkspaceProfile(userId);
  const selection = {
    profile: preservePrimary && previous ? previous.profile : profile,
    personalProfiles: workspacePersonalProfiles(previous?.personalProfiles, profile),
    artist: (profile === 'freelance' ? workspaceArtistChoices(artist) : null) || previous?.artist || null,
    preservePrimary: preservePrimary && (previous?.preservePrimary ?? true),
  };
  queuedProfiles.set(userId, selection);
  writeOnboarding(storage(), userId, { ...selection, done: true, pendingSync: true });
}

export function pendingWorkspaceProfile(userId) {
  const saved = readOnboarding(storage(), userId);
  return queuedProfiles.get(userId) || (saved?.pendingSync ? {
    profile: saved.profile, artist: saved.artist ?? null, personalProfiles: workspacePersonalProfiles(saved.personalProfiles, saved.profile), preservePrimary: saved.preservePrimary === true,
  } : null);
}

export const sameWorkspaceProfile = (first, second) => first?.profile === second?.profile &&
  first?.artist?.discipline === second?.artist?.discipline && first?.artist?.goal === second?.artist?.goal;

export async function syncWorkspaceProfile(userId, signal) {
  const pending = pendingWorkspaceProfile(userId);
  const query = pending
    ? supabase.rpc('workspace_save_account_profile', {
      p_profile: pending.profile, p_personal_profiles: pending.personalProfiles, p_artist_discipline: pending.artist?.discipline || null,
      p_artist_goal: pending.artist?.goal || null, p_preserve_primary: pending.preservePrimary,
    }).select(profileFields).single()
    : supabase.from('workspace_account_profiles').select(profileFields).eq('user_id', userId).maybeSingle();
  const { data, error } = await query.abortSignal(signal);
  if (error) throw error;
  const profile = isWorkspaceProfile(data?.profile) ? data.profile : '';
  const personalProfiles = workspacePersonalProfiles(data?.personal_profiles, profile);
  const artist = personalProfiles.includes('freelance') ? workspaceArtistChoices({ discipline: data.artist_discipline, goal: data.artist_goal }) : null;
  const selection = { profile, personalProfiles, artist };
  if (pending && JSON.stringify(pendingWorkspaceProfile(userId)) === JSON.stringify(pending)) {
    queuedProfiles.delete(userId);
    writeOnboarding(storage(), userId, { ...selection, done: true });
  }
  return selection;
}
