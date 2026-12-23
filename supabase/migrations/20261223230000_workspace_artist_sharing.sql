-- Grana · Compartir una obra de artista con otras cuentas (invitar por GBA ID, aceptar y trabajar juntos).
-- Aditiva: tablas y funciones nuevas, un disparador sobre el espacio de artista y la campana de avisos envuelta (la
-- anterior se conserva en workspace_private). No cambia espacios guardados, unidades, roles, producciones ni archivos.
-- La obra sigue viviendo en un solo lugar: el documento del artista. Quien colabora nunca lo lee ni lo escribe directo;
-- el servidor le arma su parte (artist_shared_view) y hace por él cada cambio permitido (workspace_artist_shared_act).
set lock_timeout = '5s';

-- Quién está en cada obra. Manda esta tabla, no lo que diga el documento: «active» sólo lo escribe quien aceptó.
create table workspace_private.artist_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  space_key text not null,
  project_id text not null check (char_length(project_id) between 1 and 64),
  person_id text not null check (char_length(person_id) between 1 and 64),
  user_id uuid not null references auth.users (id) on delete cascade,
  access text not null check (access in ('edit', 'comment', 'view')),
  status text not null default 'invited' check (status in ('invited', 'active', 'declined', 'left', 'removed')),
  previous_status text check (previous_status in ('invited', 'active', 'declined', 'left')),
  invites integer not null default 1,
  invited_at timestamptz not null default now(),
  answered_at timestamptz,
  removed_at timestamptz,
  check (owner_id <> user_id),
  unique (owner_id, space_key, project_id, user_id),
  unique (owner_id, space_key, person_id)
);
create index artist_shares_user on workspace_private.artist_shares (user_id) where status in ('invited', 'active');

-- Archivos que subió un colaborador para una obra. El archivo es de su cuenta; aquí queda para qué obra lo entregó.
create table workspace_private.artist_shared_files (
  file_id uuid primary key references public.workspace_artist_files (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  space_key text not null,
  project_id text not null
);
create index artist_shared_files_owner on workspace_private.artist_shared_files (owner_id);

-- Avisos de obras compartidas. No guardan textos: se arman al leerlos, así quien sale de una obra deja de verlos.
create table workspace_private.artist_notices (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  share_id uuid not null references workspace_private.artist_shares (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete cascade,
  kind text not null check (kind in ('invited', 'accepted', 'declined', 'left', 'task', 'done', 'message', 'version', 'comment')),
  item_id text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create unique index artist_notices_unread on workspace_private.artist_notices (recipient_id, share_id, kind, item_id) where read_at is null;
create index artist_notices_recipient on workspace_private.artist_notices (recipient_id, created_at desc);
create index artist_notices_share on workspace_private.artist_notices (share_id);
create index artist_notices_actor on workspace_private.artist_notices (actor_id);

-- Intentos de invitar por día: evita invitaciones en masa y adivinar qué GBA ID existen.
create table workspace_private.artist_invite_tries (
  owner_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  tries integer not null default 1,
  primary key (owner_id, day)
);

alter table workspace_private.artist_shares enable row level security;
alter table workspace_private.artist_shared_files enable row level security;
alter table workspace_private.artist_notices enable row level security;
alter table workspace_private.artist_invite_tries enable row level security;
revoke all on table workspace_private.artist_shares, workspace_private.artist_shared_files, workspace_private.artist_notices, workspace_private.artist_invite_tries
  from public, anon, authenticated;

-- Piezas chicas para leer y cambiar el documento.
create function workspace_private.json_pick(p_item jsonb, p_keys text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(p_item) e where e.key = any (p_keys);
$$;
create function workspace_private.json_list(p_data jsonb, p_key text) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_data -> p_key) = 'array' then p_data -> p_key else '[]'::jsonb end;
$$;
create function workspace_private.json_find(p_list jsonb, p_id text) returns jsonb
language sql immutable set search_path = '' as $$
  select e.value from jsonb_array_elements(p_list) e where e.value ->> 'id' = p_id limit 1;
$$;
create function workspace_private.json_put(p_list jsonb, p_item jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(case when e.value ->> 'id' = p_item ->> 'id' then p_item else e.value end order by e.ordinality), '[]'::jsonb)
  from jsonb_array_elements(p_list) with ordinality e;
$$;
create function workspace_private.js_now() returns text
language sql stable set search_path = '' as $$
  select to_char(clock_timestamp() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;
create function workspace_private.public_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(u.nombre_publico), ''), u.nombre, 'GBA ID') from public.usuarios u where u.id = p_user;
$$;

create function workspace_private.artist_ready() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not workspace_private.session_active() then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if not workspace_private.has_app_access((select auth.uid()), 'grana') then raise exception 'Tu cuenta todavía no tiene acceso a Grana.' using errcode = '42501'; end if;
end;$$;

create function workspace_private.artist_notify(p_recipient uuid, p_share uuid, p_kind text, p_item text default '') returns void
language sql security definer set search_path = '' as $$
  insert into workspace_private.artist_notices as n (recipient_id, share_id, actor_id, kind, item_id)
  select p_recipient, p_share, (select auth.uid()), p_kind, coalesce(p_item, '')
  where p_recipient is distinct from (select auth.uid())
  on conflict (recipient_id, share_id, kind, item_id) where read_at is null
  do update set created_at = now(), actor_id = excluded.actor_id;
$$;

-- Después de cada guardado del espacio: la lista de colaboradores del documento manda en quién se queda y con qué acceso
-- (quitar a alguien le quita la obra al momento), y se avisa a quien le toca algo nuevo.
create function workspace_private.artist_space_shared()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s workspace_private.artist_shares; people jsonb; person jsonb; item jsonb; before jsonb; note jsonb; author text; actor uuid := (select auth.uid());
begin
  if not exists (select 1 from workspace_private.artist_shares x where x.owner_id = new.owner_id and x.space_key = new.space_key) then return null; end if;
  if new.data -> 'collaborators' is distinct from old.data -> 'collaborators' or new.data -> 'projects' is distinct from old.data -> 'projects' then
    people := workspace_private.json_list(new.data, 'collaborators');
    for s in select * from workspace_private.artist_shares x where x.owner_id = new.owner_id and x.space_key = new.space_key loop
      person := workspace_private.json_find(people, s.person_id);
      if person is null or person ->> 'projectId' is distinct from s.project_id
        or workspace_private.json_find(workspace_private.json_list(new.data, 'projects'), s.project_id) is null then
        if s.status <> 'removed' then
          update workspace_private.artist_shares set status = 'removed', previous_status = s.status, removed_at = now() where id = s.id;
        end if;
      else
        -- «Deshacer» justo después de quitar a alguien: vuelve como estaba. Pasado ese rato hay que invitar otra vez.
        if s.status = 'removed' and s.removed_at > now() - interval '10 minutes' then
          update workspace_private.artist_shares set status = coalesce(s.previous_status, 'declined'), removed_at = null where id = s.id;
        end if;
        if person ->> 'access' in ('edit', 'comment', 'view') and person ->> 'access' <> s.access then
          update workspace_private.artist_shares set access = person ->> 'access' where id = s.id;
        end if;
      end if;
    end loop;
  end if;

  if new.data -> 'tasks' is distinct from old.data -> 'tasks' then
    for item in select e.value from jsonb_array_elements(workspace_private.json_list(new.data, 'tasks')) e
      where not workspace_private.json_list(old.data, 'tasks') @> jsonb_build_array(e.value) loop
      before := workspace_private.json_find(workspace_private.json_list(old.data, 'tasks'), item ->> 'id');
      -- Te toca un pendiente.
      if coalesce(item ->> 'personId', '') <> '' and item ->> 'personId' is distinct from before ->> 'personId' and coalesce(item ->> 'done', 'false') <> 'true' then
        perform workspace_private.artist_notify(x.user_id, x.id, 'task', item ->> 'id') from workspace_private.artist_shares x
          where x.owner_id = new.owner_id and x.space_key = new.space_key and x.person_id = item ->> 'personId' and x.status = 'active';
      end if;
      -- Un colaborador terminó algo.
      if item ->> 'done' = 'true' and before is not null and coalesce(before ->> 'done', 'false') <> 'true' and actor is distinct from new.owner_id then
        perform workspace_private.artist_notify(new.owner_id, x.id, 'done', item ->> 'id') from workspace_private.artist_shares x
          where x.owner_id = new.owner_id and x.space_key = new.space_key and x.project_id = item ->> 'projectId' and x.user_id = actor;
      end if;
      -- Mensajes: le llegan al artista, a quien le toca y a quienes ya habían escrito, menos a quien lo manda.
      for note in select e.value from jsonb_array_elements(workspace_private.json_list(item, 'comments')) e
        where workspace_private.json_find(workspace_private.json_list(before, 'comments'), e.value ->> 'id') is null loop
        author := coalesce(note ->> 'by', '');
        perform workspace_private.artist_notify(x.user_id, x.id, 'message', item ->> 'id') from workspace_private.artist_shares x
          where x.owner_id = new.owner_id and x.space_key = new.space_key and x.project_id = item ->> 'projectId' and x.status = 'active' and x.person_id <> author
            and (x.person_id = item ->> 'personId' or exists (select 1 from jsonb_array_elements(workspace_private.json_list(item, 'comments')) c where c.value ->> 'by' = x.person_id));
        if actor is distinct from new.owner_id then
          perform workspace_private.artist_notify(new.owner_id, x.id, 'message', item ->> 'id') from workspace_private.artist_shares x
            where x.owner_id = new.owner_id and x.space_key = new.space_key and x.person_id = author;
        end if;
      end loop;
    end loop;
  end if;

  if new.data -> 'versions' is distinct from old.data -> 'versions' then
    for item in select e.value from jsonb_array_elements(workspace_private.json_list(new.data, 'versions')) e
      where not workspace_private.json_list(old.data, 'versions') @> jsonb_build_array(e.value) loop
      before := workspace_private.json_find(workspace_private.json_list(old.data, 'versions'), item ->> 'id');
      if before is null and actor is distinct from new.owner_id then
        perform workspace_private.artist_notify(new.owner_id, x.id, 'version', item ->> 'id') from workspace_private.artist_shares x
          where x.owner_id = new.owner_id and x.space_key = new.space_key and x.person_id = item ->> 'by';
      end if;
      for note in select e.value from jsonb_array_elements(workspace_private.json_list(item, 'comments')) e
        where workspace_private.json_find(workspace_private.json_list(before, 'comments'), e.value ->> 'id') is null loop
        author := coalesce(note ->> 'by', '');
        perform workspace_private.artist_notify(x.user_id, x.id, 'comment', item ->> 'id') from workspace_private.artist_shares x
          where x.owner_id = new.owner_id and x.space_key = new.space_key and x.project_id = item ->> 'projectId' and x.status = 'active' and x.person_id <> author
            and (x.person_id = item ->> 'by' or exists (select 1 from jsonb_array_elements(workspace_private.json_list(item, 'comments')) c where c.value ->> 'by' = x.person_id));
        if actor is distinct from new.owner_id then
          perform workspace_private.artist_notify(new.owner_id, x.id, 'comment', item ->> 'id') from workspace_private.artist_shares x
            where x.owner_id = new.owner_id and x.space_key = new.space_key and x.person_id = author;
        end if;
      end loop;
    end loop;
  end if;
  return null;
end;$$;
create trigger workspace_artist_spaces_shared after update of data on public.workspace_artist_spaces
  for each row execute function workspace_private.artist_space_shared();

-- Invitar (o invitar otra vez) por GBA ID exacto. Devuelve {error} en vez de fallar para que el intento quede contado.
create function public.workspace_artist_invite(p_key text, p_project text, p_handle text, p_role text, p_access text, p_person text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); space public.workspace_artist_spaces; project jsonb; person jsonb; people jsonb; h text; ids uuid[]; target uuid; s workspace_private.artist_shares; n integer; v_person text; v_revision integer;
begin
  perform workspace_private.artist_ready();
  if p_access is null or p_access not in ('edit', 'comment', 'view') then raise exception 'Elige qué puede hacer.'; end if;
  if char_length(coalesce(p_role, '')) not between 1 and 40 then raise exception 'Elige su papel en la obra.'; end if;
  insert into workspace_private.artist_invite_tries as t (owner_id) values (me)
    on conflict (owner_id, day) do update set tries = t.tries + 1 returning tries into n;
  if n > 40 then return jsonb_build_object('error', 'Llegaste al límite de invitaciones de hoy. Sigue mañana.'); end if;

  select * into space from public.workspace_artist_spaces x where x.owner_id = me and x.space_key = p_key for update;
  project := workspace_private.json_find(workspace_private.json_list(space.data, 'projects'), p_project);
  if project is null then return jsonb_build_object('error', 'No encontramos esa obra. Actualiza e intenta de nuevo.'); end if;
  if coalesce(project ->> 'closedAt', '') <> '' then return jsonb_build_object('error', 'Esta obra está cerrada. Reábrela para invitar a alguien.'); end if;
  h := lower(regexp_replace(btrim(regexp_replace(btrim(coalesce(p_handle, '')), '^@+', '')), '[[:space:]]+', ' ', 'g'));
  if char_length(h) between 3 and 64 then
    select array_agg(u.id) into ids from public.usuarios u where lower(regexp_replace(btrim(u.nombre), '[[:space:]]+', ' ', 'g')) = h;
  end if;
  if coalesce(array_length(ids, 1), 0) <> 1 then return jsonb_build_object('error', 'No encontramos ese GBA ID. Pídele que te lo pase tal como lo escribe para entrar.'); end if;
  target := ids[1];
  if target = me then return jsonb_build_object('error', 'Ese GBA ID es el tuyo.'); end if;

  people := workspace_private.json_list(space.data, 'collaborators');
  select * into s from workspace_private.artist_shares x where x.owner_id = me and x.space_key = p_key and x.project_id = p_project and x.user_id = target for update;
  if s.status in ('invited', 'active') then return jsonb_build_object('error', 'Esa persona ya está en esta obra.'); end if;
  if s.id is not null and s.invites >= 5 then return jsonb_build_object('error', 'Ya le enviaste varias invitaciones a esta obra. Habla antes con esa persona.'); end if;
  if s.id is null and (select count(*) from workspace_private.artist_shares x where x.owner_id = me and x.space_key = p_key and x.project_id = p_project and x.status in ('invited', 'active')) >= 30 then
    return jsonb_build_object('error', 'Una obra admite hasta 30 colaboradores.'); end if;

  -- Conserva su lugar en la lista: así sus mensajes y versiones de antes siguen con su nombre.
  v_person := coalesce(s.person_id, nullif(p_person, ''), gen_random_uuid()::text);
  person := workspace_private.json_find(people, v_person);
  if person is not null and person ->> 'projectId' is distinct from p_project then return jsonb_build_object('error', 'Esa persona es de otra obra.'); end if;
  if s.id is null and exists (select 1 from workspace_private.artist_shares x where x.owner_id = me and x.space_key = p_key and x.person_id = v_person) then
    v_person := gen_random_uuid()::text; person := null; end if;

  if s.id is null then
    insert into workspace_private.artist_shares (owner_id, space_key, project_id, person_id, user_id, access) values (me, p_key, p_project, v_person, target, p_access) returning * into s;
  else
    update workspace_private.artist_shares set status = 'invited', previous_status = null, access = p_access, invites = invites + 1, invited_at = now(), answered_at = null, removed_at = null
      where id = s.id returning * into s;
  end if;
  person := coalesce(person, jsonb_build_object('id', v_person, 'projectId', p_project, 'note', '', 'contact', ''))
    || jsonb_build_object('name', workspace_private.public_name(target), 'gbaId', '@' || h, 'role', p_role, 'access', p_access, 'status', 'invited', 'shared', true);
  people := case when workspace_private.json_find(people, v_person) is null then people || jsonb_build_array(person) else workspace_private.json_put(people, person) end;
  update public.workspace_artist_spaces set data = jsonb_set(data, '{collaborators}', people, true) where owner_id = me and space_key = p_key returning revision into v_revision;
  perform workspace_private.artist_notify(target, s.id, 'invited');
  return jsonb_build_object('person', person, 'revision', v_revision, 'can_enter', workspace_private.has_app_access(target, 'grana'));
end;$$;

-- Lo que ve un colaborador. Lista cerrada de campos: ideas, nota para retomar, decisiones, piezas, contactos, notas sobre
-- las personas y las otras obras nunca salen. Mientras no acepta, sólo sabe de qué obra se trata. Igual a sharedWork (artistTeam.mjs).
create function workspace_private.artist_shared_view(s workspace_private.artist_shares, p_data jsonb, p_revision integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare project jsonb; person jsonb; base jsonb;
begin
  project := workspace_private.json_find(workspace_private.json_list(p_data, 'projects'), s.project_id);
  person := workspace_private.json_find(workspace_private.json_list(p_data, 'collaborators'), s.person_id);
  if project is null or person is null then return null; end if;
  base := jsonb_build_object('share', s.id, 'revision', p_revision,
    'owner', coalesce(nullif(btrim(p_data #>> '{profile,alias}'), ''), workspace_private.public_name(s.owner_id)),
    'me', workspace_private.json_pick(person, array['id', 'name', 'gbaId', 'role']) || jsonb_build_object('access', s.access, 'status', s.status));
  if s.status <> 'active' then
    return base || jsonb_build_object('project', workspace_private.json_pick(project, array['id', 'title', 'format', 'accent', 'palette', 'coverId']),
      'people', '[]'::jsonb, 'tasks', '[]'::jsonb, 'versions', '[]'::jsonb, 'documents', '[]'::jsonb);
  end if;
  return base || jsonb_build_object(
    'project', workspace_private.json_pick(project, array['id', 'title', 'format', 'accent', 'palette', 'coverId', 'concept', 'releaseOn', 'currentVersionId', 'closedAt']),
    'people', (select coalesce(jsonb_agg(workspace_private.json_pick(e.value, array['id', 'name', 'role', 'access', 'status']) order by e.ordinality), '[]'::jsonb)
      from jsonb_array_elements(workspace_private.json_list(p_data, 'collaborators')) with ordinality e where e.value ->> 'projectId' = s.project_id and coalesce(e.value ->> 'status', '') not in ('declined', 'left')),
    'tasks', (select coalesce(jsonb_agg(workspace_private.json_pick(e.value, array['id', 'projectId', 'personId', 'title', 'due', 'notes', 'done', 'comments', 'updatedAt']) order by e.ordinality), '[]'::jsonb)
      from jsonb_array_elements(workspace_private.json_list(p_data, 'tasks')) with ordinality e where e.value ->> 'projectId' = s.project_id),
    'versions', (select coalesce(jsonb_agg(workspace_private.json_pick(e.value, array['id', 'projectId', 'note', 'by', 'file', 'createdAt', 'moments', 'comments', 'sample']) order by e.ordinality), '[]'::jsonb)
      from jsonb_array_elements(workspace_private.json_list(p_data, 'versions')) with ordinality e where e.value ->> 'projectId' = s.project_id),
    'documents', (select coalesce(jsonb_agg(workspace_private.json_pick(e.value, array['id', 'projectId', 'title', 'content', 'by', 'updatedAt']) order by e.ordinality), '[]'::jsonb)
      from jsonb_array_elements(workspace_private.json_list(p_data, 'documents')) with ordinality e where e.value ->> 'projectId' = s.project_id));
end;$$;

-- Las obras que comparten contigo, para el selector de espacios y sus pestañas. Sin acceso a Grana, ninguna.
create function public.workspace_artist_shared() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not workspace_private.session_active() or not workspace_private.has_app_access((select auth.uid()), 'grana') then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('share', x.view -> 'share', 'owner', x.view -> 'owner', 'title', x.view #> '{project,title}', 'format', x.view #> '{project,format}', 'status', x.view #> '{me,status}',
      'closed', coalesce(x.view #>> '{project,closedAt}', '') <> '') order by x.invited desc, x.invited_at)
    from (select workspace_private.artist_shared_view(s, sp.data, sp.revision) as view, s.status = 'invited' as invited, s.invited_at
      from workspace_private.artist_shares s join public.workspace_artist_spaces sp on sp.owner_id = s.owner_id and sp.space_key = s.space_key
      where s.user_id = (select auth.uid()) and s.status in ('invited', 'active')) x where x.view is not null), '[]'::jsonb);
end;$$;

-- Una obra compartida. Con la revisión que ya tienes responde sólo {unchanged}: así se puede preguntar seguido.
create function public.workspace_artist_shared_work(p_share uuid, p_revision integer default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s workspace_private.artist_shares; space public.workspace_artist_spaces; result jsonb;
begin
  perform workspace_private.artist_ready();
  select * into s from workspace_private.artist_shares x where x.id = p_share and x.user_id = (select auth.uid()) and x.status in ('invited', 'active');
  if s.id is not null then
    if p_revision is not null and exists (select 1 from public.workspace_artist_spaces x where x.owner_id = s.owner_id and x.space_key = s.space_key and x.revision = p_revision) then
      return jsonb_build_object('unchanged', true, 'revision', p_revision); end if;
    select * into space from public.workspace_artist_spaces x where x.owner_id = s.owner_id and x.space_key = s.space_key;
    result := workspace_private.artist_shared_view(s, space.data, space.revision);
  end if;
  if result is null then raise exception 'Esta obra ya no se comparte contigo.' using errcode = '42501'; end if;
  return result;
end;$$;

-- Aceptar, no aceptar o salir de una obra. Sólo quien recibió la invitación puede contestarla.
create function public.workspace_artist_shared_answer(p_share uuid, p_answer text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s workspace_private.artist_shares; space public.workspace_artist_spaces; person jsonb;
begin
  perform workspace_private.artist_ready();
  if p_answer is null or p_answer not in ('active', 'declined', 'left') then raise exception 'Respuesta no válida'; end if;
  select * into s from workspace_private.artist_shares x where x.id = p_share and x.user_id = (select auth.uid());
  -- Mismo orden de candados que al guardar el espacio: primero el espacio y luego la invitación.
  if s.id is not null then select * into space from public.workspace_artist_spaces x where x.owner_id = s.owner_id and x.space_key = s.space_key for update; end if;
  select * into s from workspace_private.artist_shares x where x.id = p_share and x.user_id = (select auth.uid())
    and x.status = case when p_answer = 'left' then 'active' else 'invited' end for update;
  person := workspace_private.json_find(workspace_private.json_list(space.data, 'collaborators'), s.person_id);
  if s.id is null or person is null then raise exception 'Esta invitación ya no está disponible.' using errcode = '42501'; end if;
  update workspace_private.artist_shares set status = p_answer, answered_at = now() where id = s.id returning * into s;
  update public.workspace_artist_spaces set data = jsonb_set(data, '{collaborators}', workspace_private.json_put(data -> 'collaborators', person || jsonb_build_object('status', p_answer)))
    where owner_id = s.owner_id and space_key = s.space_key returning * into space;
  update workspace_private.artist_notices set read_at = now() where recipient_id = s.user_id and share_id = s.id and read_at is null and (kind = 'invited' or p_answer <> 'active');
  perform workspace_private.artist_notify(s.owner_id, s.id, case p_answer when 'active' then 'accepted' else p_answer end);
  return case when p_answer = 'active' then workspace_private.artist_shared_view(s, space.data, space.revision) else jsonb_build_object('status', p_answer) end;
end;$$;

-- Lo que un colaborador puede hacer, una acción a la vez. El servidor revisa el acceso, firma con su persona y escribe
-- sobre lo último guardado: nada de lo que haga otra persona al mismo tiempo se pierde.
create function public.workspace_artist_shared_act(p_share uuid, p_action text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); s workspace_private.artist_shares; space public.workspace_artist_spaces; d jsonb; project jsonb; item jsonb; note jsonb; previous jsonb; notes jsonb; file public.workspace_artist_files;
  item_id text := p_data ->> 'id'; v_list text; own boolean; at_now text := workspace_private.js_now(); body text; copied text; v_title text;
begin
  perform workspace_private.artist_ready();
  if p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 600000 then raise exception 'Datos no válidos'; end if;
  select * into s from workspace_private.artist_shares x where x.id = p_share and x.user_id = me and x.status = 'active';
  if s.id is not null then select * into space from public.workspace_artist_spaces x where x.owner_id = s.owner_id and x.space_key = s.space_key for update; end if;
  select * into s from workspace_private.artist_shares x where x.id = p_share and x.user_id = me and x.status = 'active' for share;
  d := space.data; project := workspace_private.json_find(workspace_private.json_list(d, 'projects'), s.project_id);
  if s.id is null or project is null then raise exception 'Esta obra ya no se comparte contigo.' using errcode = '42501'; end if;
  if coalesce(project ->> 'closedAt', '') <> '' then raise exception 'Esta obra está cerrada. Pídele al artista que la reabra.' using errcode = '42501'; end if;

  if p_action = 'version.add' then
    if s.access <> 'edit' then raise exception 'Tu acceso no permite subir versiones.' using errcode = '42501'; end if;
    if item_id is null or item_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Datos no válidos'; end if;
    select * into file from public.workspace_artist_files f where f.id = item_id::uuid and f.owner_id = me;
    if file.id is null then raise exception 'El archivo no llegó. Intenta subirlo otra vez.'; end if;
    if workspace_private.json_find(workspace_private.json_list(d, 'versions'), item_id) is null then
      if (select count(*) from jsonb_array_elements(workspace_private.json_list(d, 'versions')) e where e.value ->> 'projectId' = s.project_id) >= 300 then raise exception 'La obra llegó al máximo de versiones.'; end if;
      item := jsonb_build_object('id', item_id, 'projectId', s.project_id, 'note', left(btrim(coalesce(p_data ->> 'note', '')), 200), 'by', s.person_id, 'createdAt', at_now,
        'file', jsonb_build_object('name', file.name, 'size', file.bytes, 'type', file.mime));
      -- Como en la app del artista: una canción nueva hereda los momentos de la que seguía.
      if file.mime like 'audio/%' then
        select e.value into previous from jsonb_array_elements(workspace_private.json_list(d, 'versions')) e where e.value ->> 'projectId' = s.project_id
          order by (e.value ->> 'id' is not distinct from project ->> 'currentVersionId') desc, e.value ->> 'createdAt' desc limit 1;
        select jsonb_agg(m.value || jsonb_build_object('id', gen_random_uuid())) into notes from jsonb_array_elements(workspace_private.json_list(previous, 'moments')) m;
        if notes is not null then item := item || jsonb_build_object('moments', notes); end if;
      end if;
      d := jsonb_set(d, '{versions}', jsonb_build_array(item) || workspace_private.json_list(d, 'versions'), true);
      insert into workspace_private.artist_shared_files (file_id, owner_id, space_key, project_id) values (file.id, s.owner_id, s.space_key, s.project_id) on conflict (file_id) do nothing;
    end if;
  else
    v_list := case split_part(coalesce(p_action, ''), '.', 1) when 'task' then 'tasks' when 'version' then 'versions' when 'document' then 'documents' end;
    if v_list is null then raise exception 'Acción no válida'; end if;
    item := workspace_private.json_find(workspace_private.json_list(d, v_list), item_id);
    if item is null or item ->> 'projectId' is distinct from s.project_id then raise exception 'Esto ya no está en la obra.' using errcode = 'P0002'; end if;
    own := v_list = 'tasks' and item ->> 'personId' is not distinct from s.person_id;

    if p_action = 'task.done' then
      if not (own or s.access = 'edit') then raise exception 'Ese pendiente no te toca.' using errcode = '42501'; end if;
      if jsonb_typeof(p_data -> 'done') is distinct from 'boolean' then raise exception 'Datos no válidos'; end if;
      item := item || jsonb_build_object('done', p_data -> 'done', 'updatedAt', at_now);
    elsif p_action in ('task.comment', 'version.comment') then
      if not (own or s.access in ('edit', 'comment')) then raise exception 'Tu acceso no permite comentar aquí.' using errcode = '42501'; end if;
      body := left(btrim(coalesce(p_data ->> 'text', '')), 500);
      if body = '' or coalesce(p_data ->> 'comment', '') !~ '^[0-9a-f-]{36}$' then raise exception 'Escribe un mensaje.'; end if;
      notes := workspace_private.json_list(item, 'comments');
      if jsonb_array_length(notes) >= 500 then raise exception 'Esta conversación llegó al máximo de mensajes.'; end if;
      -- El mismo mensaje enviado dos veces (por una conexión mala) queda una sola vez.
      if workspace_private.json_find(notes, p_data ->> 'comment') is null then
        item := item || jsonb_build_object('comments', notes || jsonb_build_array(jsonb_build_object('id', p_data ->> 'comment', 'by', s.person_id, 'text', body, 'createdAt', at_now,
          'at', case when p_action = 'version.comment' and jsonb_typeof(p_data -> 'at') = 'number' then to_jsonb(greatest(0, least(86400, round((p_data ->> 'at')::numeric)))::integer) else 'null'::jsonb end)));
      end if;
    elsif p_action in ('task.uncomment', 'version.uncomment') then
      note := workspace_private.json_find(workspace_private.json_list(item, 'comments'), p_data ->> 'comment');
      if note is not null and note ->> 'by' is distinct from s.person_id then raise exception 'Sólo puedes quitar lo que escribiste tú.' using errcode = '42501'; end if;
      item := item || jsonb_build_object('comments', (select coalesce(jsonb_agg(e.value order by e.ordinality), '[]'::jsonb) from jsonb_array_elements(workspace_private.json_list(item, 'comments')) with ordinality e
        where e.value ->> 'id' is distinct from p_data ->> 'comment'));
    elsif p_action = 'document.save' then
      if s.access <> 'edit' then raise exception 'Tu acceso no permite escribir documentos.' using errcode = '42501'; end if;
      if (p_data ? 'content' and p_data #>> '{content,type}' is distinct from 'doc') or (p_data ? 'title' and jsonb_typeof(p_data -> 'title') <> 'string') then raise exception 'Datos no válidos'; end if;
      v_title := left(coalesce(p_data ->> 'title', item ->> 'title', ''), 120);
      if p_data ->> 'base' is distinct from item ->> 'updatedAt' and coalesce(p_data -> 'content', item -> 'content') is distinct from item -> 'content' then
        -- Alguien más lo cambió mientras escribía: su texto queda en una copia, y el original no se toca.
        copied := gen_random_uuid()::text;
        d := jsonb_set(d, '{documents}', jsonb_build_array(jsonb_build_object('id', copied, 'projectId', s.project_id, 'title', left(coalesce(nullif(v_title, ''), 'Documento') || ' (copia de ' || workspace_private.public_name(me) || ')', 120),
          'content', p_data -> 'content', 'by', s.person_id, 'updatedAt', at_now)) || workspace_private.json_list(d, 'documents'));
      else
        item := item || jsonb_build_object('title', v_title, 'content', coalesce(p_data -> 'content', item -> 'content'), 'updatedAt', at_now);
      end if;
    else raise exception 'Acción no válida';
    end if;
    d := jsonb_set(d, array[v_list], workspace_private.json_put(workspace_private.json_list(d, v_list), item));
  end if;
  if octet_length(d::text) > 4000000 then raise exception 'La obra llegó al máximo de texto que puede guardar.'; end if;
  if d is distinct from space.data then
    update public.workspace_artist_spaces set data = d where owner_id = s.owner_id and space_key = s.space_key returning * into space;
  end if;
  return workspace_private.artist_shared_view(s, space.data, space.revision) || case when copied is null then '{}'::jsonb else jsonb_build_object('copied', copied) end;
end;$$;

-- Abrir un archivo de una obra compartida: la portada y las versiones de esa obra, nada más.
create function public.workspace_artist_shared_file(p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); f public.workspace_artist_files;
begin
  perform workspace_private.artist_ready();
  select * into f from public.workspace_artist_files x where x.id = p_id;
  if f.id is null then return null; end if;
  if f.owner_id = me or exists (select 1 from workspace_private.artist_shared_files l where l.file_id = f.id and l.owner_id = me) then return f.url; end if;
  if exists (
    select 1 from workspace_private.artist_shares s join public.workspace_artist_spaces sp on sp.owner_id = s.owner_id and sp.space_key = s.space_key
    where s.user_id = me and s.status in ('invited', 'active')
      and (f.owner_id = s.owner_id or exists (select 1 from workspace_private.artist_shared_files l where l.file_id = f.id and l.owner_id = s.owner_id and l.project_id = s.project_id))
      and (workspace_private.json_find(workspace_private.json_list(sp.data, 'projects'), s.project_id) ->> 'coverId' = p_id::text
        or (s.status = 'active' and workspace_private.json_find(workspace_private.json_list(sp.data, 'versions'), p_id::text) ->> 'projectId' = s.project_id))
  ) then return f.url; end if;
  return null;
end;$$;

-- Los avisos de obras compartidas llegan a la misma campana.
create function workspace_private.artist_notice_rows() returns table (row_id uuid, created timestamptz, read_on timestamptz, body jsonb)
language sql stable security definer set search_path = '' as $$
  select n.id, n.created_at, n.read_at, jsonb_build_object('id', n.id, 'event_type', 'artist.' || n.kind, 'created_at', n.created_at, 'read_at', n.read_at,
    'project_id', null, 'deliverable_id', null, 'project_title', x.project, 'share_id', n.share_id, 'artist_project_id', s.project_id, 'artist_item_id', n.item_id, 'artist_owner', n.recipient_id = s.owner_id,
    'title', case n.kind when 'invited' then 'Te invitaron a una obra' when 'accepted' then 'Invitación aceptada' when 'declined' then 'No aceptó la invitación' when 'left' then 'Salió de la obra'
      when 'task' then 'Te toca un pendiente' when 'done' then 'Pendiente terminado' when 'message' then 'Mensaje nuevo' when 'version' then 'Versión nueva' else 'Comentario nuevo' end,
    'body', case when n.kind in ('invited', 'accepted', 'declined', 'left') then x.actor when x.item is null then x.actor else x.actor || ' · ' || x.item end)
  from workspace_private.artist_notices n
  join workspace_private.artist_shares s on s.id = n.share_id
  join public.workspace_artist_spaces sp on sp.owner_id = s.owner_id and sp.space_key = s.space_key
  cross join lateral (select
    case when n.actor_id = s.owner_id then coalesce(nullif(btrim(sp.data #>> '{profile,alias}'), ''), workspace_private.public_name(s.owner_id)) else workspace_private.public_name(n.actor_id) end as actor,
    workspace_private.json_find(workspace_private.json_list(sp.data, 'projects'), s.project_id) ->> 'title' as project,
    case when n.kind in ('task', 'done', 'message') then workspace_private.json_find(workspace_private.json_list(sp.data, 'tasks'), n.item_id) ->> 'title'
      when n.kind in ('version', 'comment') then workspace_private.json_find(workspace_private.json_list(sp.data, 'versions'), n.item_id) #>> '{file,name}' end as item) x
  where n.recipient_id = (select auth.uid()) and x.project is not null and workspace_private.has_app_access(n.recipient_id, 'grana')
    and (n.recipient_id = s.owner_id or (n.recipient_id = s.user_id and s.status = case when n.kind = 'invited' then 'invited' else 'active' end))
  order by n.created_at desc limit 60;
$$;

alter function public.workspace_notifications() rename to notifications_before_artist;
alter function public.notifications_before_artist() set schema workspace_private;
create function public.workspace_notifications() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare result jsonb; extra jsonb; unread integer;
begin
  result := workspace_private.notifications_before_artist();
  select coalesce(jsonb_agg(r.body), '[]'), count(*) filter (where r.read_on is null) into extra, unread from workspace_private.artist_notice_rows() r;
  if extra = '[]'::jsonb then return result; end if;
  return result || jsonb_build_object('unread_count', (result ->> 'unread_count')::integer + unread,
    'items', (select jsonb_agg(x.value) from (select e.value from jsonb_array_elements((result -> 'items') || extra) e order by (e.value ->> 'created_at')::timestamptz desc limit 60) x));
end;$$;

alter function public.workspace_read_notification(uuid, timestamptz) rename to read_notification_before_artist;
alter function public.read_notification_before_artist(uuid, timestamptz) set schema workspace_private;
create function public.workspace_read_notification(p_id uuid default null, p_before timestamptz default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare notice jsonb; changed integer := 0; result jsonb;
begin
  if p_id is not null and exists (select 1 from workspace_private.artist_notices n where n.id = p_id and n.recipient_id = auth.uid()) then
    if not workspace_private.session_active() then raise exception 'Sesión revocada o cuenta suspendida' using errcode = '42501'; end if;
    select r.body into notice from workspace_private.artist_notice_rows() r where r.row_id = p_id;
    if notice is null then raise exception 'Este aviso ya no está disponible.' using errcode = '42501'; end if;
    update workspace_private.artist_notices set read_at = coalesce(read_at, now()) where id = p_id;
    return notice || jsonb_build_object('inbox', public.workspace_notifications());
  end if;
  if p_id is null and p_before is not null and p_before <= now() and workspace_private.session_active() then
    update workspace_private.artist_notices n set read_at = now() where n.recipient_id = auth.uid() and n.read_at is null and n.created_at <= p_before;
    get diagnostics changed = row_count;
  end if;
  result := workspace_private.read_notification_before_artist(p_id, p_before);
  return case when changed > 0 then result || jsonb_build_object('read', coalesce((result ->> 'read')::integer, 0) + changed) else result end;
end;$$;

revoke all on function workspace_private.json_pick(jsonb, text[]), workspace_private.json_list(jsonb, text), workspace_private.json_find(jsonb, text), workspace_private.json_put(jsonb, jsonb), workspace_private.js_now(),
  workspace_private.public_name(uuid), workspace_private.artist_ready(), workspace_private.artist_notify(uuid, uuid, text, text), workspace_private.artist_space_shared(),
  workspace_private.artist_shared_view(workspace_private.artist_shares, jsonb, integer), workspace_private.artist_notice_rows(),
  workspace_private.notifications_before_artist(), workspace_private.read_notification_before_artist(uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.workspace_artist_invite(text, text, text, text, text, text), public.workspace_artist_shared(), public.workspace_artist_shared_work(uuid, integer), public.workspace_artist_shared_answer(uuid, text),
  public.workspace_artist_shared_act(uuid, text, jsonb), public.workspace_artist_shared_file(uuid), public.workspace_notifications(), public.workspace_read_notification(uuid, timestamptz) from public, anon;
grant execute on function public.workspace_artist_invite(text, text, text, text, text, text), public.workspace_artist_shared(), public.workspace_artist_shared_work(uuid, integer), public.workspace_artist_shared_answer(uuid, text),
  public.workspace_artist_shared_act(uuid, text, jsonb), public.workspace_artist_shared_file(uuid), public.workspace_notifications(), public.workspace_read_notification(uuid, timestamptz) to authenticated;
reset lock_timeout;
notify pgrst, 'reload schema';
