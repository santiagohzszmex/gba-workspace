create table public.workspace_account_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile text not null check (profile in ('student', 'teacher', 'freelance', 'studio', 'company')),
  personal_profiles text[] not null default '{}' check (
    personal_profiles <@ array['student', 'teacher', 'freelance'] and array_position(personal_profiles, null) is null
    and cardinality(personal_profiles) <= 3
  ),
  artist_discipline text check (artist_discipline in ('music', 'visual', 'audiovisual', 'writing', 'mixed')),
  artist_goal text check (artist_goal in ('ideas', 'work', 'dates')),
  check (profile = 'freelance' or 'freelance' = any(personal_profiles) or (artist_discipline is null and artist_goal is null))
);

alter table public.workspace_account_profiles enable row level security;
revoke all on table public.workspace_account_profiles from public, anon, authenticated;
grant select, insert, update on table public.workspace_account_profiles to authenticated;

create policy workspace_account_profile_read on public.workspace_account_profiles
  for select to authenticated using (user_id = (select auth.uid()));

create policy workspace_account_profile_create on public.workspace_account_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy workspace_account_profile_change on public.workspace_account_profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Une las preferencias de la cuenta en una sola operación. Las unidades y sus permisos se consultan por separado.
create function public.workspace_save_account_profile(
  p_profile text,
  p_personal_profiles text[] default '{}',
  p_artist_discipline text default null,
  p_artist_goal text default null,
  p_preserve_primary boolean default false
) returns public.workspace_account_profiles
language sql security invoker set search_path = '' as $$
  insert into public.workspace_account_profiles as saved (user_id, profile, personal_profiles, artist_discipline, artist_goal)
  values (
    auth.uid(), p_profile,
    array(select distinct choice from unnest(coalesce(p_personal_profiles, '{}') ||
      case when p_profile in ('student', 'teacher', 'freelance') then array[p_profile] else '{}'::text[] end) choice order by choice),
    p_artist_discipline, p_artist_goal
  )
  on conflict (user_id) do update set
    profile = case when p_preserve_primary then saved.profile else excluded.profile end,
    personal_profiles = array(select distinct choice from unnest(saved.personal_profiles || excluded.personal_profiles ||
      case when saved.profile in ('student', 'teacher', 'freelance') then array[saved.profile] else '{}'::text[] end) choice order by choice),
    artist_discipline = coalesce(excluded.artist_discipline, saved.artist_discipline),
    artist_goal = coalesce(excluded.artist_goal, saved.artist_goal)
  returning *;
$$;

revoke all on function public.workspace_save_account_profile(text, text[], text, text, boolean) from public, anon, authenticated;
grant execute on function public.workspace_save_account_profile(text, text[], text, text, boolean) to authenticated;
