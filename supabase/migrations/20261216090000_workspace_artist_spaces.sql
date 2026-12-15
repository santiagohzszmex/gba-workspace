-- Grana · Espacio de artista guardado en la cuenta.
-- Aditiva: sólo crea tablas y funciones nuevas. No toca unidades, roles, producciones, Mi espacio ni permisos.
-- El espacio de cada artista es un documento (obras, pendientes, ideas, documentos, versiones con momentos y
-- comentarios, colaboradores y piezas) que sólo su dueño lee y cambia. Las fotos y los audios viven en Cloudinary,
-- privados; aquí sólo queda su registro, que escribe la función del servidor después de comprobar el archivo.

create table public.workspace_artist_spaces (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  space_key text not null check (space_key ~ '^[a-z0-9][a-z0-9:_-]{0,63}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 4000000),
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, space_key)
);

-- Archivos del espacio de artista en Cloudinary (tipo «authenticated»: nadie los ve sin el enlace firmado).
-- id es el mismo que usa el documento del espacio (portada, foto, nota de voz o versión).
create table public.workspace_artist_files (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  space_key text not null check (space_key ~ '^[a-z0-9][a-z0-9:_-]{0,63}$'),
  public_id text not null unique check (char_length(public_id) <= 200),
  resource_type text not null check (resource_type in ('image', 'video', 'raw')),
  format text not null default '' check (char_length(format) <= 16),
  bytes bigint not null check (bytes >= 0),
  name text not null default '' check (char_length(name) <= 200),
  mime text not null default '' check (char_length(mime) <= 100),
  url text not null check (url ~ '^https://res\.cloudinary\.com/'),
  created_at timestamptz not null default now()
);
create index workspace_artist_files_owner on public.workspace_artist_files (owner_id);

-- Interruptor y límites de subida. Empieza apagado: se enciende con la autorización de Santiago cuando Cloudinary
-- esté listo. account_bytes null = todavía sin límite por cuenta (los números se deciden en el chat general de GBA).
create table workspace_private.artist_storage_policy (
  id boolean primary key default true check (id),
  uploads_enabled boolean not null default false,
  max_file_bytes bigint not null default 104857600 check (max_file_bytes > 0),
  account_bytes bigint check (account_bytes is null or account_bytes > 0),
  updated_at timestamptz not null default now()
);
insert into workspace_private.artist_storage_policy (id) values (true);
revoke all on table workspace_private.artist_storage_policy from public, anon, authenticated;

-- Guardián: el dueño no cambia y cada cambio sube la revisión en uno (sirve para detectar otra ventana).
create function workspace_private.artist_space_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.owner_id <> old.owner_id or new.space_key <> old.space_key then raise exception 'El espacio no cambia de dueño'; end if;
    new.revision := old.revision + 1;
    new.created_at := old.created_at;
  else
    new.revision := 1;
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end;$$;
revoke all on function workspace_private.artist_space_guard() from public, anon, authenticated;
create trigger workspace_artist_spaces_guard before insert or update on public.workspace_artist_spaces
  for each row execute function workspace_private.artist_space_guard();

alter table public.workspace_artist_spaces enable row level security;
alter table public.workspace_artist_files enable row level security;
revoke all on table public.workspace_artist_spaces, public.workspace_artist_files from public, anon, authenticated;
grant select, insert, update, delete on table public.workspace_artist_spaces to authenticated;
grant select on table public.workspace_artist_files to authenticated;
create policy workspace_artist_spaces_owner on public.workspace_artist_spaces
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy workspace_artist_files_owner on public.workspace_artist_files
  for select to authenticated using (owner_id = (select auth.uid()));
-- Como Mi espacio: sólo con acceso a Grana (beta cerrada). Se suma a la regla de dueño.
create policy workspace_artist_spaces_grana on public.workspace_artist_spaces as restrictive
  for all to authenticated using ((select public.gba_has_app_access('grana'))) with check ((select public.gba_has_app_access('grana')));
create policy workspace_artist_files_grana on public.workspace_artist_files as restrictive
  for select to authenticated using ((select public.gba_has_app_access('grana')));

-- Guardar con la revisión que tenías: si otra ventana guardó antes, no se pisa (error 40001) y se recarga.
create function public.workspace_artist_space_save(p_key text, p_data jsonb, p_revision integer)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_revision integer;
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if p_revision is null or p_revision < 0 then raise exception 'Revisión inválida'; end if;
  if p_revision = 0 then
    insert into public.workspace_artist_spaces (owner_id, space_key, data) values ((select auth.uid()), p_key, p_data)
      on conflict (owner_id, space_key) do nothing returning revision into v_revision;
  else
    update public.workspace_artist_spaces set data = p_data
      where owner_id = (select auth.uid()) and space_key = p_key and revision = p_revision
      returning revision into v_revision;
  end if;
  if v_revision is null then
    raise exception 'Tu espacio cambió en otra ventana. Se cargó la última versión.' using errcode = '40001';
  end if;
  return v_revision;
end;$$;
revoke all on function public.workspace_artist_space_save(text, jsonb, integer) from public, anon;
grant execute on function public.workspace_artist_space_save(text, jsonb, integer) to authenticated;

-- Cuánto llevas y qué deja subir la política (para el indicador de espacio y para la función del servidor).
create function public.workspace_artist_storage()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'uploads_enabled', p.uploads_enabled,
    'max_file_bytes', p.max_file_bytes,
    'account_bytes', p.account_bytes,
    'used_bytes', coalesce((select sum(f.bytes) from public.workspace_artist_files f where f.owner_id = (select auth.uid())), 0))
  from workspace_private.artist_storage_policy p where (select auth.uid()) is not null;
$$;
revoke all on function public.workspace_artist_storage() from public, anon;
grant execute on function public.workspace_artist_storage() to authenticated;

-- Sólo la función del servidor (service_role) consulta la política de otra cuenta y registra archivos ya comprobados.
create function public.workspace_artist_media_policy(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grana', workspace_private.has_app_access(p_owner, 'grana'),
    'uploads_enabled', p.uploads_enabled,
    'max_file_bytes', p.max_file_bytes,
    'account_bytes', p.account_bytes,
    'used_bytes', coalesce((select sum(f.bytes) from public.workspace_artist_files f where f.owner_id = p_owner), 0))
  from workspace_private.artist_storage_policy p;
$$;
revoke all on function public.workspace_artist_media_policy(uuid) from public, anon, authenticated;
grant execute on function public.workspace_artist_media_policy(uuid) to service_role;

create function public.workspace_artist_file_register(p_id uuid, p_owner uuid, p_key text, p_public_id text,
  p_resource_type text, p_format text, p_bytes bigint, p_name text, p_mime text, p_url text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_public_id <> 'grana/artists/' || p_owner::text || '/' || p_id::text then raise exception 'El archivo no es de esta cuenta'; end if;
  insert into public.workspace_artist_files (id, owner_id, space_key, public_id, resource_type, format, bytes, name, mime, url)
    values (p_id, p_owner, p_key, p_public_id, p_resource_type, coalesce(p_format, ''), p_bytes, left(coalesce(p_name, ''), 200), left(coalesce(p_mime, ''), 100), p_url)
    on conflict (id) do nothing;
  if not exists (select 1 from public.workspace_artist_files where id = p_id and owner_id = p_owner) then
    raise exception 'El archivo no es de esta cuenta';
  end if;
end;$$;
revoke all on function public.workspace_artist_file_register(uuid, uuid, text, text, text, text, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.workspace_artist_file_register(uuid, uuid, text, text, text, text, bigint, text, text, text) to service_role;
