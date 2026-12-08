create table public.workspace_account_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  profile text not null check (profile in ('student', 'teacher', 'freelance', 'studio', 'company'))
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
