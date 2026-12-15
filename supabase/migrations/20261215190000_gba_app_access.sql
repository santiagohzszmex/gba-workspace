-- Grana y Ultramar · acceso por invitación (beta cerrada).
-- Aditiva: una tabla privada, un interruptor y funciones nuevas. No toca unidades, roles, producciones ni licencias.
-- Quién entra a Grana: quien tiene un cargo vigente en una unidad (hoy, el equipo de GIMG y el dueño de la plataforma)
-- o quien recibió acceso a mano. Para Ultramar sólo cuenta el acceso a mano (Ultramar lo leerá en su propio cambio).
-- Para abrir una app a todos sin cambiar código: update workspace_private.app_access_policy set open = true where app = '…'.

create table workspace_private.app_access_policy (
  app text primary key check (app in ('grana', 'ultramar')),
  open boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into workspace_private.app_access_policy (app, open) values ('grana', false), ('ultramar', false);

create table workspace_private.app_access (
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null check (app in ('grana', 'ultramar')),
  reason text not null default '' check (char_length(reason) <= 200),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (user_id, app)
);
revoke all on table workspace_private.app_access_policy, workspace_private.app_access from public, anon, authenticated;

create function workspace_private.has_app_access(p_user uuid, p_app text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select p_user is not null and (
    exists (select 1 from workspace_private.app_access_policy p where p.app = p_app and p.open)
    or exists (select 1 from workspace_private.app_access a where a.user_id = p_user and a.app = p_app and a.revoked_at is null)
    or (p_app = 'grana' and exists (
      select 1 from public.workspace_access_grants g
      where g.user_id = p_user and g.revoked_at is null and g.starts_at <= now() and (g.expires_at is null or g.expires_at > now())
    ))
  );
$$;
revoke all on function workspace_private.has_app_access(uuid, text) from public, anon, authenticated;

-- Lo que la app pregunta al entrar: ¿esta cuenta puede usar Grana o Ultramar?
create function public.gba_app_access() returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object(
    'grana', workspace_private.has_app_access(auth.uid(), 'grana'),
    'ultramar', workspace_private.has_app_access(auth.uid(), 'ultramar')
  );
$$;
revoke all on function public.gba_app_access() from public, anon;
grant execute on function public.gba_app_access() to authenticated;

-- Para las reglas de las tablas: sólo responde por la cuenta de la sesión.
create function public.gba_has_app_access(p_app text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select workspace_private.has_app_access(auth.uid(), p_app);
$$;
revoke all on function public.gba_has_app_access(text) from public, anon;
grant execute on function public.gba_has_app_access(text) to authenticated;

-- Mi espacio (personal y creativo) sólo funciona con acceso a Grana. Se suma a la regla de dueño que ya existe.
create policy workspace_personal_documents_grana on public.workspace_personal_documents as restrictive
  for all to authenticated using ((select public.gba_has_app_access('grana'))) with check ((select public.gba_has_app_access('grana')));
create policy workspace_personal_tasks_grana on public.workspace_personal_tasks as restrictive
  for all to authenticated using ((select public.gba_has_app_access('grana'))) with check ((select public.gba_has_app_access('grana')));
create policy workspace_personal_subjects_grana on public.workspace_personal_subjects as restrictive
  for all to authenticated using ((select public.gba_has_app_access('grana'))) with check ((select public.gba_has_app_access('grana')));
create policy workspace_personal_preferences_grana on public.workspace_personal_preferences as restrictive
  for all to authenticated using ((select public.gba_has_app_access('grana'))) with check ((select public.gba_has_app_access('grana')));

-- Administración (sólo el dueño de la plataforma): ver, dar y quitar acceso por GBA ID.
create function public.gba_app_access_list() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform workspace_private.require('platform.manage', null);
  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'handle', u.nombre, 'name', u.nombre_publico, 'app', a.app,
      'reason', a.reason, 'granted_at', a.granted_at) order by a.granted_at desc)
    from workspace_private.app_access a join public.usuarios u on u.id = a.user_id
    where a.revoked_at is null
  ), '[]'::jsonb);
end;$$;

create function public.gba_app_access_grant(p_handle text, p_app text, p_reason text default '') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare target uuid;
begin
  perform workspace_private.require('platform.manage', null);
  if p_app not in ('grana', 'ultramar') then raise exception 'Elige Grana o Ultramar'; end if;
  if char_length(coalesce(p_reason, '')) > 200 then raise exception 'El motivo es demasiado largo'; end if;
  target := public.workspace_license_recipient(p_handle);
  insert into workspace_private.app_access as a (user_id, app, reason, granted_by)
  values (target, p_app, btrim(coalesce(p_reason, '')), auth.uid())
  on conflict (user_id, app) do update set revoked_at = null, reason = excluded.reason, granted_by = excluded.granted_by, granted_at = now();
  perform workspace_private.log(null, null, null, null, 'app_access.granted', target, jsonb_build_object('app', p_app));
  return jsonb_build_object('user_id', target, 'app', p_app);
end;$$;

create function public.gba_app_access_revoke(p_user_id uuid, p_app text) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform workspace_private.require('platform.manage', null);
  update workspace_private.app_access set revoked_at = now() where user_id = p_user_id and app = p_app and revoked_at is null;
  if not found then raise exception 'Esa cuenta no tenía acceso'; end if;
  perform workspace_private.log(null, null, null, null, 'app_access.revoked', p_user_id, jsonb_build_object('app', p_app));
end;$$;

revoke all on function public.gba_app_access_list(), public.gba_app_access_grant(text, text, text), public.gba_app_access_revoke(uuid, text) from public, anon;
grant execute on function public.gba_app_access_list(), public.gba_app_access_grant(text, text, text), public.gba_app_access_revoke(uuid, text) to authenticated;
