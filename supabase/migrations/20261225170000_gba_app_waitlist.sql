-- Grana y Ultramar · lista de espera de la beta cerrada.
-- Aditiva: una tabla privada, dos disparadores (`app_access` y `accounts`) y funciones nuevas. No cambia quién tiene acceso hoy.
-- Una fila por persona y app; se borra con la cuenta. Sólo la propia persona se apunta o se sale; sólo el dueño de la
-- plataforma ve la lista y da acceso. No pide edad, escuela, correo ni ningún otro dato.
-- Ultramar usa las mismas funciones: gba_app_waitlist(), gba_app_waitlist_join('ultramar') y gba_app_waitlist_leave('ultramar').
set lock_timeout = '5s';

create table workspace_private.app_waitlist (
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null check (app in ('grana', 'ultramar')),
  joined_at timestamptz not null default now(),
  primary key (user_id, app)
);
create index app_waitlist_order on workspace_private.app_waitlist (app, joined_at, user_id);
alter table workspace_private.app_waitlist enable row level security;
revoke all on table workspace_private.app_waitlist from public, anon, authenticated;

-- Quien recibe acceso, por el camino que sea, deja de esperar.
create function workspace_private.app_waitlist_done() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if new.revoked_at is null then
    delete from workspace_private.app_waitlist w where w.user_id = new.user_id and w.app = new.app;
  end if;
  return new;
end;$$;
create trigger app_waitlist_done after insert or update on workspace_private.app_access
  for each row execute function workspace_private.app_waitlist_done();

-- Borrar la cuenta borra su lugar. El borrado de Supabase es suave: la fila de auth.users se queda y el «on delete cascade» no
-- se activa, así que se usa la misma señal que Cloft: `accounts.reason = 'deleted'`.
create function workspace_private.app_waitlist_erase_account() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  delete from workspace_private.app_waitlist w where w.user_id = new.user_id;
  return null;
end;$$;
create trigger accounts_erase_app_waitlist after insert or update of reason on workspace_private.accounts
  for each row when (new.reason = 'deleted') execute function workspace_private.app_waitlist_erase_account();

-- Desde cuándo espera la cuenta de la sesión en cada app (null si no está apuntada).
create function public.gba_app_waitlist() returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select jsonb_build_object(
    'grana', (select w.joined_at from workspace_private.app_waitlist w where w.user_id = auth.uid() and w.app = 'grana'),
    'ultramar', (select w.joined_at from workspace_private.app_waitlist w where w.user_id = auth.uid() and w.app = 'ultramar'));
$$;

-- Apuntarse dos veces conserva el primer lugar. Quien ya tiene acceso no se apunta: la app se abre.
create function public.gba_app_waitlist_join(p_app text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare since timestamptz;
begin
  if not workspace_private.session_active() then raise exception 'Vuelve a iniciar sesión.' using errcode = '42501'; end if;
  if p_app is null or p_app not in ('grana', 'ultramar') then raise exception 'Elige Grana o Ultramar'; end if;
  if workspace_private.has_app_access(auth.uid(), p_app) then return jsonb_build_object('access', true, 'joined_at', null); end if;
  insert into workspace_private.app_waitlist (user_id, app) values (auth.uid(), p_app) on conflict (user_id, app) do nothing;
  select w.joined_at into since from workspace_private.app_waitlist w where w.user_id = auth.uid() and w.app = p_app;
  return jsonb_build_object('access', false, 'joined_at', since);
end;$$;

create function public.gba_app_waitlist_leave(p_app text) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
begin
  if not workspace_private.session_active() then raise exception 'Vuelve a iniciar sesión.' using errcode = '42501'; end if;
  delete from workspace_private.app_waitlist w where w.user_id = auth.uid() and w.app = p_app;
end;$$;

-- Quién espera de verdad: sin cuentas suspendidas ni personas que ya entran por su cargo o porque la app está abierta.
create function workspace_private.app_waitlist_people(p_app text) returns table (user_id uuid, joined_at timestamptz, handle text, name text, removed boolean)
language sql stable security definer set search_path = pg_catalog, pg_temp as $$
  select w.user_id, w.joined_at, u.nombre, nullif(btrim(coalesce(u.nombre_publico, '')), ''),
    exists (select 1 from workspace_private.app_access a where a.user_id = w.user_id and a.app = w.app and a.revoked_at is not null)
  from workspace_private.app_waitlist w join public.usuarios u on u.id = w.user_id
  where w.app = p_app and not workspace_private.has_app_access(w.user_id, w.app)
    and not exists (select 1 from workspace_private.accounts s where s.user_id = w.user_id and s.suspended_at is not null);
$$;

-- Administración (sólo el dueño de la plataforma): cuántos esperan y quiénes, en orden de llegada.
-- `removed` avisa que a esa persona ya se le había quitado el acceso.
create function public.gba_app_waitlist_list(p_app text, p_limit integer default 200) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
begin
  perform workspace_private.require('platform.manage', null);
  if p_app is null or p_app not in ('grana', 'ultramar') then raise exception 'Elige Grana o Ultramar'; end if;
  return (with waiting as materialized (select * from workspace_private.app_waitlist_people(p_app)),
    first_ones as (select * from waiting order by joined_at, user_id limit least(greatest(coalesce(p_limit, 200), 1), 200))
    select jsonb_build_object('total', (select count(*) from waiting), 'people', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', f.user_id, 'handle', f.handle, 'name', f.name, 'joined_at', f.joined_at, 'removed', f.removed)
        order by f.joined_at, f.user_id) from first_ones f), '[]'::jsonb)));
end;$$;

-- Da acceso justo a las personas que se confirmaron en pantalla. Si alguien se salió mientras tanto, se queda fuera.
create function public.gba_app_waitlist_grant(p_app text, p_users uuid[]) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare person uuid; granted integer := 0;
begin
  perform workspace_private.require('platform.manage', null);
  if p_app is null or p_app not in ('grana', 'ultramar') then raise exception 'Elige Grana o Ultramar'; end if;
  if coalesce(cardinality(p_users), 0) not between 1 and 200 then raise exception 'Elige entre 1 y 200 personas'; end if;
  for person in select w.user_id from workspace_private.app_waitlist w
    where w.app = p_app and w.user_id = any (p_users) and w.user_id in (select p.user_id from workspace_private.app_waitlist_people(p_app) p)
    order by w.joined_at, w.user_id for update of w loop
    insert into workspace_private.app_access as a (user_id, app, reason, granted_by) values (person, p_app, 'Lista de espera', auth.uid())
    on conflict (user_id, app) do update set revoked_at = null, reason = excluded.reason, granted_by = excluded.granted_by, granted_at = now();
    perform workspace_private.log(null, null, null, null, 'app_access.granted', person, jsonb_build_object('app', p_app, 'from', 'waitlist'));
    granted := granted + 1;
  end loop;
  return jsonb_build_object('granted', granted, 'skipped', cardinality(p_users) - granted);
end;$$;

revoke all on function workspace_private.app_waitlist_done(), workspace_private.app_waitlist_erase_account(), workspace_private.app_waitlist_people(text) from public, anon, authenticated, service_role;
revoke all on function public.gba_app_waitlist(), public.gba_app_waitlist_join(text), public.gba_app_waitlist_leave(text),
  public.gba_app_waitlist_list(text, integer), public.gba_app_waitlist_grant(text, uuid[]) from public, anon;
grant execute on function public.gba_app_waitlist(), public.gba_app_waitlist_join(text), public.gba_app_waitlist_leave(text),
  public.gba_app_waitlist_list(text, integer), public.gba_app_waitlist_grant(text, uuid[]) to authenticated;
reset lock_timeout;
notify pgrst, 'reload schema';
