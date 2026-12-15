-- Workspace · Espacio personal (tareas, documentos, materias con horario y calendario de cada persona).
-- Aditiva: sólo crea tablas nuevas. No toca unidades, roles, producciones ni permisos editoriales.
-- Cada fila pertenece a una cuenta (owner_id) y sólo esa cuenta puede leerla o cambiarla.
-- Se borra sola junto con la cuenta (on delete cascade).

create table public.workspace_personal_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space_kind text not null default 'personal' check (space_kind in ('personal', 'creative')),
  title text not null default '' check (char_length(title) <= 160),
  subject text not null default '' check (char_length(subject) <= 80),
  content jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb
    check (jsonb_typeof(content) = 'object' and content->>'type' = 'doc' and octet_length(content::text) <= 1000000),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_personal_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space_kind text not null default 'personal' check (space_kind in ('personal', 'creative')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  subject text not null default '' check (char_length(subject) <= 80),
  notes text not null default '' check (char_length(notes) <= 4000),
  due_on date,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  done_at timestamptz,
  -- Calificación que recibió la tarea; la escala (de 10 o de 100) la da su materia.
  grade numeric(5,2) check (grade is null or (grade >= 0 and grade <= 100)),
  document_id uuid references public.workspace_personal_documents (id) on delete set null,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Áreas de la vida de cada persona con su horario semanal. Hoy la escuela (materias o grupos de un docente), pero el
-- tipo deja lugar a trabajo o proyectos, deportes o actividades y lo personal sin cambiar la tabla.
-- kind: materia (con calificaciones) · trabajo · actividad · personal.
-- schedule: [{"day":1-7 (lunes=1), "start":"HH:MM", "end":"HH:MM"}], hasta 21 bloques; se valida en el guardián.
create table public.workspace_personal_subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space_kind text not null default 'personal' check (space_kind in ('personal', 'creative')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  kind text not null default 'materia' check (kind in ('materia', 'trabajo', 'actividad', 'personal')),
  color text not null default 'carmin' check (color in ('carmin', 'anil', 'oro', 'jade', 'ciruela', 'tierra', 'pizarra', 'rosa')),
  teacher text not null default '' check (char_length(teacher) <= 80),
  room text not null default '' check (char_length(room) <= 40),
  grade_scale smallint not null default 10 check (grade_scale in (10, 100)),
  schedule jsonb not null default '[]'::jsonb,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workspace_personal_subjects_name on public.workspace_personal_subjects (owner_id, space_kind, lower(btrim(name)));

-- Preferencias de Mi espacio que siguen a la cuenta en todos sus dispositivos. Hoy, el inicio con widgets:
-- home = [{"id":"focus","size":"medium"}, …] en orden, o null para el inicio original. Una fila por cuenta y espacio.
create table public.workspace_personal_preferences (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space_kind text not null default 'personal' check (space_kind in ('personal', 'creative')),
  home jsonb,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, space_kind)
);

create index workspace_personal_documents_owner on public.workspace_personal_documents (owner_id, updated_at desc);
create index workspace_personal_tasks_owner on public.workspace_personal_tasks (owner_id, due_on);
create index workspace_personal_tasks_document on public.workspace_personal_tasks (document_id);

-- Límites por cuenta, para que nadie llene la base por error.
create function workspace_private.personal_space_guard() returns trigger language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then raise exception 'Sólo puedes crear elementos en tu espacio personal'; end if;
    if tg_table_name = 'workspace_personal_tasks'
       and (select count(*) from public.workspace_personal_tasks where owner_id = new.owner_id) >= 5000 then
      raise exception 'Llegaste al límite de 5,000 tareas personales';
    end if;
    if tg_table_name = 'workspace_personal_documents'
       and (select count(*) from public.workspace_personal_documents where owner_id = new.owner_id) >= 1000 then
      raise exception 'Llegaste al límite de 1,000 documentos personales';
    end if;
    if tg_table_name = 'workspace_personal_subjects'
       and (select count(*) from public.workspace_personal_subjects where owner_id = new.owner_id) >= 60 then
      raise exception 'Llegaste al límite de 60 materias';
    end if;
    new.revision := 1; new.created_at := now(); new.updated_at := now();
  else
    if new.owner_id is distinct from old.owner_id or new.created_at is distinct from old.created_at or new.space_kind is distinct from old.space_kind then
      raise exception 'No se puede cambiar el dueño, el espacio ni la fecha de creación';
    end if;
    new.revision := old.revision + 1; new.updated_at := now();
  end if;
  if tg_table_name = 'workspace_personal_tasks' then
    new.title := btrim(new.title); new.subject := btrim(new.subject);
    if new.document_id is not null and not exists (
      select 1 from public.workspace_personal_documents d where d.id = new.document_id and d.owner_id = new.owner_id and d.space_kind = new.space_kind
    ) then raise exception 'El documento no pertenece a tu espacio personal'; end if;
  elsif tg_table_name = 'workspace_personal_subjects' then
    new.name := btrim(new.name); new.teacher := btrim(new.teacher); new.room := btrim(new.room);
    if jsonb_typeof(new.schedule) <> 'array' or jsonb_array_length(new.schedule) > 21 or exists (
      select 1 from jsonb_array_elements(new.schedule) slot
      where jsonb_typeof(slot) <> 'object'
         or (select count(*) from jsonb_object_keys(slot)) <> 3
         or jsonb_typeof(slot->'day') <> 'number' or (slot->>'day') !~ '^[1-7]$'
         or coalesce(slot->>'start', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         or coalesce(slot->>'end', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
         or (slot->>'start') >= (slot->>'end')
    ) then raise exception 'Revisa el horario: cada clase necesita día, hora de inicio y hora de fin'; end if;
  elsif tg_table_name = 'workspace_personal_preferences' then
    -- Sólo la forma: hasta 20 widgets, cada uno con su nombre y un tamaño conocido, sin repetir.
    if new.home is not null and (jsonb_typeof(new.home) <> 'array' or jsonb_array_length(new.home) > 20 or exists (
      select 1 from jsonb_array_elements(new.home) item
      where jsonb_typeof(item) <> 'object'
         or (select count(*) from jsonb_object_keys(item)) <> 2
         or jsonb_typeof(item->'id') <> 'string' or (item->>'id') !~ '^[a-z]{1,24}$'
         or coalesce(item->>'size', '') not in ('small', 'medium', 'large')
    ) or (select count(distinct item->>'id') from jsonb_array_elements(new.home) item) <> jsonb_array_length(new.home))
    then raise exception 'Revisa el inicio: cada widget necesita su nombre y un tamaño (chico, mediano o grande)'; end if;
  else
    new.subject := btrim(new.subject);
  end if;
  return new;
end;$$;
revoke all on function workspace_private.personal_space_guard() from public, anon, authenticated;

create trigger workspace_personal_documents_guard before insert or update on public.workspace_personal_documents
  for each row execute function workspace_private.personal_space_guard();
create trigger workspace_personal_tasks_guard before insert or update on public.workspace_personal_tasks
  for each row execute function workspace_private.personal_space_guard();
create trigger workspace_personal_subjects_guard before insert or update on public.workspace_personal_subjects
  for each row execute function workspace_private.personal_space_guard();
create trigger workspace_personal_preferences_guard before insert or update on public.workspace_personal_preferences
  for each row execute function workspace_private.personal_space_guard();

alter table public.workspace_personal_documents enable row level security;
alter table public.workspace_personal_tasks enable row level security;
alter table public.workspace_personal_subjects enable row level security;
alter table public.workspace_personal_preferences enable row level security;
revoke all on table public.workspace_personal_documents, public.workspace_personal_tasks, public.workspace_personal_subjects, public.workspace_personal_preferences from public, anon, authenticated;
grant select, insert, update, delete on table public.workspace_personal_documents, public.workspace_personal_tasks, public.workspace_personal_subjects, public.workspace_personal_preferences to authenticated;

create policy workspace_personal_documents_owner on public.workspace_personal_documents
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_personal_tasks_owner on public.workspace_personal_tasks
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_personal_subjects_owner on public.workspace_personal_subjects
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_personal_preferences_owner on public.workspace_personal_preferences
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
