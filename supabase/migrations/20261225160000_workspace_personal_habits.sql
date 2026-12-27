-- Grana · Mi espacio para toda la semana: a qué hora vas a la escuela y lo que haces cada semana (gimnasio, correr, leer).
-- weekly = cuántas veces por semana quieres hacerlo cuando no tiene días fijos; null = no lo dijiste.
-- workspace_personal_checkins = una marca por actividad y día: «done» (lo hice) o «skipped» (hoy no).
-- school = qué días vas a la escuela, a qué hora entras y a qué hora sales; null = no lo dijiste.
-- Aditiva: dos columnas opcionales y una tabla nueva. No cambia datos, funciones ni reglas de acceso existentes; una app
-- anterior sigue funcionando igual. Para dejar de usarla basta con que la web no la lea; no hace falta borrarla.
alter table public.workspace_personal_subjects
  add column weekly smallint check (weekly between 1 and 7);

alter table public.workspace_personal_preferences
  add column school jsonb,
  add constraint workspace_personal_preferences_school check (school is null or coalesce(
    case when jsonb_typeof(school) = 'object' and jsonb_typeof(school -> 'days') = 'array' then
      school - array['days', 'start', 'end'] = '{}'::jsonb and jsonb_array_length(school -> 'days') between 1 and 7
      and school -> 'days' <@ '[1, 2, 3, 4, 5, 6, 7]'::jsonb
      and school ->> 'start' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and school ->> 'end' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      and school ->> 'start' < school ->> 'end' end, false));

create table public.workspace_personal_checkins (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid not null references public.workspace_personal_subjects (id) on delete cascade,
  day date not null,
  state text not null default 'done' check (state in ('done', 'skipped')),
  updated_at timestamptz not null default now(),
  primary key (area_id, day)
);
create index workspace_personal_checkins_owner on public.workspace_personal_checkins (owner_id, day desc);

-- La marca es de quien tiene la actividad, y sólo de días cercanos: hasta dos meses atrás y, por la diferencia de horario, mañana.
create function workspace_private.personal_checkin_guard() returns trigger language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.owner_id is distinct from auth.uid() or not exists (
    select 1 from public.workspace_personal_subjects a where a.id = new.area_id and a.owner_id = new.owner_id
  ) then raise exception 'Esa actividad no es de tu espacio personal'; end if;
  if tg_op = 'UPDATE' and (new.owner_id, new.area_id, new.day) is distinct from (old.owner_id, old.area_id, old.day) then
    raise exception 'Una marca no cambia de actividad ni de día';
  end if;
  if new.day not between current_date - 62 and current_date + 1 then raise exception 'Sólo puedes marcar días recientes'; end if;
  new.updated_at := now();
  return new;
end;$$;
revoke all on function workspace_private.personal_checkin_guard() from public, anon, authenticated;
create trigger workspace_personal_checkins_guard before insert or update on public.workspace_personal_checkins
  for each row execute function workspace_private.personal_checkin_guard();

alter table public.workspace_personal_checkins enable row level security;
revoke all on table public.workspace_personal_checkins from public, anon, authenticated;
grant select, insert, update, delete on table public.workspace_personal_checkins to authenticated;
create policy workspace_personal_checkins_owner on public.workspace_personal_checkins
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
