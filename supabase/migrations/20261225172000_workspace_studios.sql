-- Grana · estudios además de GIMG. Aditiva y apagada: nadie puede crear un estudio hasta encender `studio_policy.open`.
-- GIMG conserva su unidad, sus cargos, sus permisos y sus funciones. Un estudio nuevo usa los mismos cargos dentro de su propia unidad.
-- Para encender:  update workspace_private.studio_policy set open = true;
-- Para que el equipo invitado entre a Grana sin acceso propio:  update workspace_private.studio_policy set team_enters = true;
set lock_timeout = '4s';

create table workspace_private.studio_policy (
  singleton boolean primary key default true check (singleton),
  open boolean not null default false,               -- ¿se pueden crear estudios?
  team_enters boolean not null default false,        -- ¿la gente invitada a un estudio entra a Grana durante la beta?
  per_person integer not null default 1 check (per_person between 1 and 20),
  members_max integer not null default 15 check (members_max between 2 and 500),      -- cuenta también las invitaciones sin responder
  storage_bytes bigint not null default 1000000000 check (storage_bytes >= 0),        -- por estudio
  storage_total bigint not null default 4000000000 check (storage_total >= 0),        -- entre todos: GIMG nunca se queda sin lugar por ellos
  updated_at timestamptz not null default now()
);
insert into workspace_private.studio_policy default values;

-- Los estudios que nacen desde la app. GIMG no está aquí.
create table workspace_private.studios (
  unit_id uuid primary key references public.workspace_units (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete set null,
  storage_bytes bigint check (storage_bytes >= 0),   -- sólo si se le da un límite distinto
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index studios_owner on workspace_private.studios (owner_id);

create table workspace_private.studio_invitations (
  unit_id uuid not null references workspace_private.studios (unit_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  declined_at timestamptz,
  primary key (unit_id, user_id)
);
create index studio_invitations_person on workspace_private.studio_invitations (user_id) where accepted_at is null and declined_at is null;
create index studio_invitations_sender on workspace_private.studio_invitations (invited_by, created_at);

alter table workspace_private.studio_policy enable row level security;
alter table workspace_private.studios enable row level security;
alter table workspace_private.studio_invitations enable row level security;
revoke all on table workspace_private.studio_policy, workspace_private.studios, workspace_private.studio_invitations from public, anon, authenticated;

create function workspace_private.is_studio(p_unit uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select exists (select 1 from workspace_private.studios s where s.unit_id = p_unit);
$$;

-- 1. Cargos: los mismos de siempre, ahora también en los estudios registrados. Cualquier otra unidad sigue sin poder usarlos.
create function workspace_private.guard_role_unit() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if new.access_role like 'gimg_%' and not workspace_private.is_studio(new.unit_id)
    and not exists (select 1 from public.workspace_units where id = new.unit_id and slug = 'gimg') then
    raise exception 'Este cargo sólo existe dentro de un estudio';
  end if;
  return new;
end;$$;
drop trigger workspace_gimg_role_unit on public.workspace_access_grants;
create trigger workspace_gimg_role_unit before insert or update on public.workspace_access_grants
  for each row execute function workspace_private.guard_role_unit();

-- 2. A un estudio nadie entra sin aceptar: ni por la pantalla de integrantes ni por el comando antiguo.
create function workspace_private.guard_studio_member() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if not workspace_private.is_studio(new.unit_id) or new.membership_status in ('departed', 'inactive', 'suspended') then return new; end if;
  if tg_op = 'UPDATE' and old.membership_status <> 'departed' then return new; end if;
  if exists (select 1 from workspace_private.studios s where s.unit_id = new.unit_id and s.owner_id = new.user_id)
    or exists (select 1 from workspace_private.studio_invitations i where i.unit_id = new.unit_id and i.user_id = new.user_id and i.accepted_at is not null) then return new; end if;
  raise exception 'Invita a esta persona: entra al estudio cuando acepta.' using errcode = '42501';
end;$$;
create trigger workspace_studio_member before insert or update on public.workspace_unit_memberships
  for each row execute function workspace_private.guard_studio_member();

-- 3. Lo «publicado» de un estudio se queda en el estudio: la lista pública es la de GIMG.
create function workspace_private.keep_studio_private() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if new.is_public and exists (select 1 from public.workspace_deliverables d where d.id = new.deliverable_id and workspace_private.is_studio(d.unit_id)) then
    new.is_public := false;
  end if;
  return new;
end;$$;
create trigger workspace_studio_publication before insert or update on public.workspace_publications
  for each row execute function workspace_private.keep_studio_private();

-- 4. Archivos: los estudios pueden subir, con su propio límite y con un tope entre todos.
create or replace function public.workspace_upload_policy() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  if not workspace_private.session_active() or not exists (
    select 1 from public.workspace_units u where (u.slug = 'gimg' or workspace_private.is_studio(u.id)) and workspace_private.member(u.id)
  ) then raise exception 'Membresía activa requerida' using errcode = '42501'; end if;
  return (select to_jsonb(c) - 'singleton' from workspace_private.upload_policy c where singleton);
end;$$;

create or replace function workspace_private.image_project_enabled(p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce((select p.images_enabled and (p.images_all_projects or p_project = any(p.image_project_ids))
    and exists (select 1 from public.workspace_projects e join public.workspace_units u on u.id = e.unit_id
      where e.id = p_project and e.deleted_at is null and e.status <> 'archived' and (u.slug = 'gimg' or workspace_private.is_studio(u.id)))
    from workspace_private.upload_policy p where singleton), false);
$$;

-- Lo que ocupa un estudio; sin argumento, lo que ocupan todos juntos.
create function workspace_private.studio_bytes(p_unit uuid default null) returns bigint
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  with tasks as (select d.id from public.workspace_deliverables d join workspace_private.studios s on s.unit_id = d.unit_id where p_unit is null or d.unit_id = p_unit),
    works as (select p.id from public.workspace_projects p join workspace_private.studios s on s.unit_id = p.unit_id where p_unit is null or p.unit_id = p_unit)
  select (coalesce((select sum(a.size_bytes) from workspace_private.image_assets a join tasks t on t.id = a.deliverable_id where not coalesce(a.quota_released, false)), 0)
    + coalesce((select sum(r.size_bytes) from workspace_private.image_derived_reservations r join workspace_private.image_assets a on a.id = r.asset_id join tasks t on t.id = a.deliverable_id where r.state <> 'cleaned'), 0)
    + coalesce((select sum(o.size_bytes) from workspace_private.reference_originals o join workspace_private.edition_references e on e.id = o.reference_id join works w on w.id = e.project_id where o.status <> 'failed'), 0))::bigint;
$$;
create function workspace_private.studio_limit(p_unit uuid) returns bigint
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce(s.storage_bytes, p.storage_bytes) from workspace_private.studios s, workspace_private.studio_policy p where s.unit_id = p_unit;
$$;
create function workspace_private.studio_quota() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare u uuid;
begin
  if tg_table_name = 'image_assets' then select d.unit_id into u from public.workspace_deliverables d where d.id = new.deliverable_id;
  elsif tg_table_name = 'reference_originals' then select p.unit_id into u from workspace_private.edition_references e join public.workspace_projects p on p.id = e.project_id where e.id = new.reference_id;
  else select d.unit_id into u from workspace_private.image_assets a join public.workspace_deliverables d on d.id = a.deliverable_id where a.id = new.asset_id; end if;
  if not workspace_private.is_studio(u) then return new; end if;
  -- El mismo candado que ya usa la capacidad general: dos subidas a la vez no se saltan el límite.
  perform 1 from workspace_private.original_limits where singleton for update;
  if workspace_private.studio_bytes(u) + new.size_bytes > workspace_private.studio_limit(u) then raise exception 'Tu estudio ya no tiene espacio para este archivo.'; end if;
  if workspace_private.studio_bytes() + new.size_bytes > (select storage_total from workspace_private.studio_policy) then
    raise exception 'Por ahora no podemos guardar más archivos. Avísanos y lo resolvemos.';
  end if;
  return new;
end;$$;
create trigger studio_quota before insert on workspace_private.image_assets for each row execute function workspace_private.studio_quota();
create trigger studio_quota before insert on workspace_private.image_derived_reservations for each row execute function workspace_private.studio_quota();
create trigger studio_quota before insert on workspace_private.reference_originals for each row execute function workspace_private.studio_quota();

-- Un estudio ve su propio espacio, no el de todo GBA.
alter function public.workspace_reference_bundle(uuid) rename to reference_bundle_before_studios;
alter function public.reference_bundle_before_studios(uuid) set schema workspace_private;
create function public.workspace_reference_bundle(p_project_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare out jsonb := workspace_private.reference_bundle_before_studios(p_project_id); u uuid;
begin
  select p.unit_id into u from public.workspace_projects p where p.id = p_project_id;
  if not workspace_private.is_studio(u) or jsonb_typeof(out -> 'storage') is distinct from 'object' then return out; end if;
  return jsonb_set(out, '{storage}', (out -> 'storage') || jsonb_build_object('capacity_bytes', workspace_private.studio_limit(u), 'used_bytes', workspace_private.studio_bytes(u)));
end;$$;

-- 5. La actividad se decide por estudio: ser colaborador en GIMG ya no recorta lo que ves en el tuyo.
alter policy audit_read on public.workspace_audit using (
  workspace_private.allowed('audit.read_scoped', unit_id, project_id, area_id, deliverable_id) and (actor_id = auth.uid() or not exists (
    select 1 from public.workspace_access_grants g where g.user_id = auth.uid() and g.access_role = 'gimg_contributor' and g.revoked_at is null and g.unit_id = workspace_audit.unit_id)));

-- 6. Acceso a Grana. Lo propio (abierta a todos, acceso dado o cargo en GIMG) igual que antes; crear un estudio no te da acceso para siempre.
create function workspace_private.has_own_app_access(p_user uuid, p_app text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select p_user is not null and (
    exists (select 1 from workspace_private.app_access_policy p where p.app = p_app and p.open)
    or exists (select 1 from workspace_private.app_access a where a.user_id = p_user and a.app = p_app and a.revoked_at is null)
    or (p_app = 'grana' and exists (
      select 1 from public.workspace_access_grants g
      where g.user_id = p_user and g.revoked_at is null and g.starts_at <= now() and (g.expires_at is null or g.expires_at > now())
        and (g.unit_id is null or not workspace_private.is_studio(g.unit_id))
    ))
  );
$$;
create or replace function workspace_private.has_app_access(p_user uuid, p_app text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select workspace_private.has_own_app_access(p_user, p_app) or (p_app = 'grana' and p_user is not null
    and exists (select 1 from workspace_private.studio_policy where team_enters) and exists (
      select 1 from workspace_private.studios s where s.closed_at is null and s.owner_id is distinct from p_user
        and (s.owner_id is null or workspace_private.has_own_app_access(s.owner_id, 'grana'))
        and (exists (select 1 from public.workspace_unit_memberships m where m.unit_id = s.unit_id and m.user_id = p_user
            and m.membership_status in ('active', 'continuity_requested', 'continuity_confirmed') and m.suspended_at is null and (m.expires_at is null or m.expires_at > now()))
          or exists (select 1 from workspace_private.studio_invitations i where i.unit_id = s.unit_id and i.user_id = p_user and i.accepted_at is null and i.declined_at is null))
    ));
$$;

-- 7. Crear, nombrar, invitar, aceptar y salirse.
create function workspace_private.studio_name(p_name text) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare clean text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(clean) not between 2 and 60 then raise exception 'Escribe un nombre de 2 a 60 letras.'; end if;
  return clean;
end;$$;

create function workspace_private.can_create_studio(p_user uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select coalesce((select p.open and workspace_private.has_own_app_access(p_user, 'grana')
    and (select count(*) from workspace_private.studios s where s.owner_id = p_user and s.closed_at is null) < p.per_person
    from workspace_private.studio_policy p), false);
$$;

create function public.workspace_studio_create(p_name text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare me uuid := auth.uid(); clean text := workspace_private.studio_name(p_name); u uuid := gen_random_uuid(); g uuid;
begin
  if not workspace_private.session_active() then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  perform 1 from public.usuarios where id = me for update; -- Dos toques seguidos no crean dos estudios de más.
  if not workspace_private.can_create_studio(me) then raise exception 'Por ahora no puedes crear otro estudio.' using errcode = '42501'; end if;
  insert into public.workspace_units (id, slug, name) values (u, 'estudio-' || replace(u::text, '-', ''), clean);
  insert into workspace_private.studios (unit_id, owner_id) values (u, me);
  insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values (u, me, 'active');
  insert into public.workspace_access_grants (user_id, access_role, unit_id, scope_type, scope_id, granted_by, reason, cargo_key)
    values (me, 'gimg_direction', u, 'unit', u, me, 'Creó el estudio', 'direction') returning id into g;
  insert into public.workspace_assignments (user_id, assignment_role, unit_id, assigned_by, grant_id, function_key) values (me, 'direction', u, me, g, 'direction');
  perform workspace_private.log(u, null, null, null, 'studio.created', u);
  return jsonb_build_object('id', u, 'name', clean);
end;$$;

create function public.workspace_studio_rename(p_unit_id uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare clean text := workspace_private.studio_name(p_name); before text;
begin
  if not workspace_private.is_studio(p_unit_id) then raise exception 'Este estudio no se puede renombrar desde aquí.' using errcode = '42501'; end if;
  perform workspace_private.require('unit.settings.manage', p_unit_id);
  select name into before from public.workspace_units where id = p_unit_id for update;
  update public.workspace_units set name = clean where id = p_unit_id;
  perform workspace_private.log(p_unit_id, null, null, null, 'studio.renamed', p_unit_id, jsonb_build_object('before', before, 'after', clean));
  return jsonb_build_object('id', p_unit_id, 'name', clean);
end;$$;

create function workspace_private.studio_invite(p_unit uuid, p_person uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare me uuid := auth.uid(); i workspace_private.studio_invitations; places integer;
begin
  if not workspace_private.session_active() then raise exception 'Sesión revocada o cuenta suspendida' using errcode = '42501'; end if;
  perform workspace_private.require('unit.members.invite', p_unit);
  perform 1 from workspace_private.studios where unit_id = p_unit for update;
  if p_person is null or not exists (select 1 from public.usuarios where id = p_person)
    or exists (select 1 from workspace_private.accounts where user_id = p_person and suspended_at is not null) then raise exception 'GBA ID no encontrado'; end if;
  if exists (select 1 from public.workspace_unit_memberships where unit_id = p_unit and user_id = p_person and membership_status <> 'departed') then
    raise exception 'Esa persona ya es integrante; modifica su acceso desde la ficha'; end if;
  select * into i from workspace_private.studio_invitations where unit_id = p_unit and user_id = p_person;
  if i.user_id is not null and i.accepted_at is null and i.declined_at is null then return jsonb_build_object('userId', p_person, 'pending', true); end if;
  if i.declined_at > now() - interval '30 days' then raise exception 'Por ahora no puedes volver a invitar a esta persona.'; end if;
  if (select count(*) from workspace_private.studio_invitations where invited_by = me and created_at > now() - interval '1 day') >= 40 then
    raise exception 'Ya enviaste muchas invitaciones hoy. Intenta mañana.'; end if;
  select (select count(*) from public.workspace_unit_memberships where unit_id = p_unit and membership_status <> 'departed')
    + (select count(*) from workspace_private.studio_invitations where unit_id = p_unit and accepted_at is null and declined_at is null) into places;
  if places >= (select members_max from workspace_private.studio_policy) then raise exception 'Tu estudio ya llegó al máximo de integrantes.'; end if;
  insert into workspace_private.studio_invitations (unit_id, user_id, invited_by) values (p_unit, p_person, me)
    on conflict (unit_id, user_id) do update set invited_by = me, created_at = now(), accepted_at = null, declined_at = null;
  perform workspace_private.log(p_unit, null, null, null, 'studio.invited', p_person);
  return jsonb_build_object('userId', p_person, 'pending', true);
end;$$;

-- La pantalla de integrantes sigue llamando a la misma función: en un estudio, invitar ya no mete a nadie sin preguntar.
alter function public.workspace_people_action(uuid, text, jsonb) rename to people_action_before_studios;
alter function public.people_action_before_studios(uuid, text, jsonb) set schema workspace_private;
create function public.workspace_people_action(p_unit_id uuid, p_action text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if p_action = 'invite' and workspace_private.is_studio(p_unit_id) then return workspace_private.studio_invite(p_unit_id, nullif(p_data ->> 'userId', '')::uuid); end if;
  return workspace_private.people_action_before_studios(p_unit_id, p_action, p_data);
end;$$;

create function public.workspace_studio_answer(p_unit_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare me uuid := auth.uid(); s workspace_private.studios;
begin
  if not workspace_private.session_active() then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  select * into s from workspace_private.studios where unit_id = p_unit_id for update;
  perform 1 from workspace_private.studio_invitations i where i.unit_id = p_unit_id and i.user_id = me and i.accepted_at is null and i.declined_at is null for update;
  if not found or s.closed_at is not null then raise exception 'Esta invitación ya no está disponible.' using errcode = '42501'; end if;
  if not coalesce(p_accept, false) then
    update workspace_private.studio_invitations set declined_at = now() where unit_id = p_unit_id and user_id = me;
    return jsonb_build_object('accepted', false);
  end if;
  update workspace_private.studio_invitations set accepted_at = now() where unit_id = p_unit_id and user_id = me;
  insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values (p_unit_id, me, 'active')
    on conflict (unit_id, user_id) do update set membership_status = 'active', suspended_at = null, expires_at = null, joined_at = now();
  perform workspace_private.log(p_unit_id, null, null, null, 'studio.joined', me);
  return jsonb_build_object('accepted', true, 'id', p_unit_id);
end;$$;

create function public.workspace_studio_cancel_invite(p_unit_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform workspace_private.require('unit.members.invite', p_unit_id);
  delete from workspace_private.studio_invitations where unit_id = p_unit_id and user_id = p_user_id and accepted_at is null and declined_at is null;
end;$$;

create function public.workspace_studio_invited(p_unit_id uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform workspace_private.require('unit.members.invite', p_unit_id);
  return coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', coalesce(nullif(u.nombre_publico, ''), u.nombre), 'handle', u.nombre, 'created_at', i.created_at) order by i.created_at)
    from workspace_private.studio_invitations i join public.usuarios u on u.id = i.user_id where i.unit_id = p_unit_id and i.accepted_at is null and i.declined_at is null), '[]');
end;$$;

-- Salirse: se quitan sus cargos y permisos; su trabajo se queda en el estudio.
create function workspace_private.studio_depart(p_unit uuid, p_person uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  update public.workspace_access_grants set revoked_at = now() where unit_id = p_unit and user_id = p_person and revoked_at is null;
  update public.workspace_delegations set revoked_at = now() where unit_id = p_unit and delegate_user_id = p_person and revoked_at is null;
  update public.workspace_assignments set expires_at = greatest(now(), starts_at + interval '1 microsecond') where unit_id = p_unit and user_id = p_person and (expires_at is null or expires_at > now());
  update public.workspace_unit_memberships set membership_status = 'departed' where unit_id = p_unit and user_id = p_person;
  delete from workspace_private.studio_invitations where unit_id = p_unit and user_id = p_person;
end;$$;
create function public.workspace_studio_leave(p_unit_id uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare me uuid := auth.uid(); s workspace_private.studios;
begin
  if not workspace_private.session_active() then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  select * into s from workspace_private.studios where unit_id = p_unit_id for update;
  if s.unit_id is null or not workspace_private.member(p_unit_id) then raise exception 'No eres integrante de este estudio.' using errcode = '42501'; end if;
  if s.owner_id = me then raise exception 'Este estudio es tuyo: no puedes salirte de él.' using errcode = '42501'; end if;
  perform workspace_private.log(p_unit_id, null, null, null, 'studio.left', me);
  perform workspace_private.studio_depart(p_unit_id, me);
end;$$;

-- 8. Lo que la app lee al abrir: tus estudios, tus invitaciones y si puedes crear uno.
alter function public.workspace_context() rename to context_before_studios;
alter function public.context_before_studios() set schema workspace_private;
create function public.workspace_context() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare out jsonb := workspace_private.context_before_studios(); me uuid := auth.uid();
begin
  if not workspace_private.session_active() then return out; end if;
  return out || jsonb_build_object(
    'units', coalesce((select jsonb_agg(x.value || case when s.unit_id is null then '{}'::jsonb else jsonb_build_object('studio', true, 'owner', s.owner_id is not distinct from me) end order by x.ordinality)
      from jsonb_array_elements(out -> 'units') with ordinality x left join workspace_private.studios s on s.unit_id = (x.value ->> 'id')::uuid), '[]'),
    'can_create_studio', workspace_private.can_create_studio(me),
    'studio_invitations', coalesce((select jsonb_agg(jsonb_build_object('unit_id', w.id, 'name', w.name, 'from', coalesce(nullif(p.nombre_publico, ''), p.nombre), 'handle', p.nombre, 'created_at', i.created_at) order by i.created_at desc)
      from workspace_private.studio_invitations i join workspace_private.studios s on s.unit_id = i.unit_id and s.closed_at is null join public.workspace_units w on w.id = i.unit_id left join public.usuarios p on p.id = i.invited_by
      where i.user_id = me and i.accepted_at is null and i.declined_at is null), '[]'));
end;$$;

-- 9. Borrar la cuenta (borrado suave: la señal es `accounts.reason = 'deleted'`). El estudio pasa a otra persona de Dirección;
--    si no queda nadie, se cierra y pierde su nombre. Con equipo pero sin Dirección se queda sin dueño y sigue funcionando.
create function workspace_private.studios_erase_account() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare s record; heir uuid;
begin
  delete from workspace_private.studio_invitations where user_id = new.user_id;
  for s in select * from workspace_private.studios where owner_id = new.user_id for update loop
    select m.user_id into heir from public.workspace_unit_memberships m
      join public.workspace_access_grants g on g.unit_id = m.unit_id and g.user_id = m.user_id and g.access_role = 'gimg_direction' and g.scope_type = 'unit' and g.revoked_at is null and (g.expires_at is null or g.expires_at > now())
      where m.unit_id = s.unit_id and m.user_id <> new.user_id and m.membership_status = 'active' and m.suspended_at is null order by m.joined_at limit 1;
    update workspace_private.studios set owner_id = heir where unit_id = s.unit_id;
    if heir is null and not exists (select 1 from public.workspace_unit_memberships m where m.unit_id = s.unit_id and m.user_id <> new.user_id and m.membership_status not in ('departed', 'inactive')) then
      update workspace_private.studios set closed_at = now() where unit_id = s.unit_id;
      update public.workspace_units set name = 'Estudio cerrado' where id = s.unit_id;
      delete from workspace_private.studio_invitations where unit_id = s.unit_id;
    end if;
  end loop;
  return null;
end;$$;
create trigger accounts_erase_studios after insert or update of reason on workspace_private.accounts
  for each row when (new.reason = 'deleted') execute function workspace_private.studios_erase_account();

-- 10. Mensajes que decían «GIMG» y ahora también lee gente de otros estudios. Sólo cambia el texto; si no está, la migración se detiene.
do $$
declare t record; def text;
begin
  for t in select * from (values
    ('workspace_private.people_action_before_studios(uuid,text,jsonb)', 'La persona no es integrante de GIMG', 'La persona no es integrante de este equipo'),
    ('workspace_private.people_action_before_studios(uuid,text,jsonb)', 'La persona debe tener acceso activo y vigente a GIMG', 'La persona debe tener acceso activo y vigente a este equipo'),
    ('workspace_private.people_action_before_studios(uuid,text,jsonb)', 'Selecciona una edición disponible de GIMG', 'Selecciona una producción disponible'),
    ('workspace_private.people_action_before_studios(uuid,text,jsonb)', 'El rango técnico de GBA no es un cargo de GIMG', 'Ese rango no es un cargo de este equipo'),
    ('workspace_private.people_guard(uuid,text,jsonb)', 'Rol técnico inválido para GIMG', 'Ese cargo no existe en este equipo'),
    ('workspace_private.notify_audit()', 'Tu acceso de GIMG se actualizó', 'Tu acceso al equipo se actualizó'),
    ('public.workspace_send_document(uuid,uuid[],integer)', 'ya no está disponible en GIMG', 'ya no está disponible en el equipo'),
    ('public.workspace_document_inbox(uuid,boolean,timestamptz,uuid)', 'Sin acceso a la bandeja de GIMG', 'Sin acceso a esta bandeja')
  ) v(fn, old_text, new_text) loop
    def := pg_get_functiondef(t.fn::regprocedure);
    if position(t.old_text in def) = 0 then raise exception 'Texto no encontrado en %: %', t.fn, t.old_text; end if;
    execute replace(def, t.old_text, t.new_text);
  end loop;
end;$$;

revoke all on function workspace_private.is_studio(uuid), workspace_private.guard_role_unit(), workspace_private.guard_studio_member(), workspace_private.keep_studio_private(),
  workspace_private.image_project_enabled(uuid), workspace_private.studio_bytes(uuid), workspace_private.studio_limit(uuid), workspace_private.studio_quota(), workspace_private.reference_bundle_before_studios(uuid),
  workspace_private.has_own_app_access(uuid, text), workspace_private.has_app_access(uuid, text), workspace_private.studio_name(text), workspace_private.can_create_studio(uuid), workspace_private.studio_invite(uuid, uuid),
  workspace_private.people_action_before_studios(uuid, text, jsonb), workspace_private.studio_depart(uuid, uuid), workspace_private.context_before_studios(), workspace_private.studios_erase_account() from public, anon, authenticated;
revoke all on function public.workspace_upload_policy(), public.workspace_reference_bundle(uuid), public.workspace_people_action(uuid, text, jsonb), public.workspace_context(), public.workspace_studio_create(text), public.workspace_studio_rename(uuid, text),
  public.workspace_studio_answer(uuid, boolean), public.workspace_studio_cancel_invite(uuid, uuid), public.workspace_studio_invited(uuid), public.workspace_studio_leave(uuid) from public, anon;
grant execute on function public.workspace_upload_policy(), public.workspace_reference_bundle(uuid), public.workspace_people_action(uuid, text, jsonb), public.workspace_context(), public.workspace_studio_create(text), public.workspace_studio_rename(uuid, text),
  public.workspace_studio_answer(uuid, boolean), public.workspace_studio_cancel_invite(uuid, uuid), public.workspace_studio_invited(uuid), public.workspace_studio_leave(uuid) to authenticated;
reset lock_timeout;
