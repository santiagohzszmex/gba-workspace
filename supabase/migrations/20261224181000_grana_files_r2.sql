-- Grana · Fotos y audios personales en Cloudflare R2 (Worker «grana-files»), ya no en Cloudinary.
-- Va después de 20261224180000. No mueve nada: no hay archivos subidos. Las subidas quedan en espera hasta poner la
-- dirección del Worker y la huella de su llave en workspace_private.cloud_settings (paso de activación, aparte).

-- El nombre interno del archivo (public_id) es su lugar en R2. El enlace ya no se guarda: es temporal y lo da el Worker.
alter table public.workspace_artist_files alter column url drop not null;

-- Un archivo por solicitud: Cloudflare acepta hasta 100 MB.
update workspace_private.artist_storage_policy set max_file_bytes = 95000000, updated_at = now();

-- La app de escritorio anterior todavía conoce el camino de Cloudinary: se le dice que por ahora no se puede subir.
revoke execute on function public.workspace_artist_file_register(uuid, uuid, text, text, text, text, bigint, text, text, text) from service_role;
create or replace function public.workspace_artist_media_policy(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select workspace_private.artist_media_policy_before_cloud(p_owner)
    || jsonb_build_object('uploads_enabled', false, 'used_bytes', workspace_private.cloud_used(p_owner));
$$;

-- La dirección a la que habla la app; null mientras no se active.
create function public.grana_files_gateway()
returns text language sql stable security definer set search_path = '' as $$
  select s.files_url from workspace_private.cloud_settings s where s.gate_hash is not null and (select auth.uid()) is not null;
$$;

create function workspace_private.files_owner(p_gateway_key text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  perform workspace_private.cloud_gate(p_gateway_key);
  perform workspace_private.artist_ready();
  return (select auth.uid());
end;$$;

-- Motivo por el que no cabe, en palabras, o null.
create function workspace_private.files_problem(p_owner uuid, p_bytes bigint)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when not p.uploads_enabled then 'Las fotos y los audios se activan pronto. Por ahora no se pueden subir.'
    when p_bytes is null or p_bytes < 1 then 'El archivo está vacío.'
    when p_bytes > p.max_file_bytes then 'El archivo pesa más de ' || p.max_file_bytes / 1000000 || ' MB.'
    when workspace_private.cloud_used(p_owner) + p_bytes > p.account_bytes then 'Ya no te queda espacio para archivos.'
    -- Tope de toda la app, junto con los archivos de los equipos: no pasar de lo gratis sin que Santiago lo decida.
    when (select coalesce(sum(f.bytes), 0) from public.workspace_artist_files f) + p_bytes
      + (select coalesce(max(l.allocated_bytes), 0) from workspace_private.original_limits l) > s.total_bytes then 'Por ahora no podemos guardar más archivos. Avísanos y lo resolvemos.'
  end
  from workspace_private.artist_storage_policy p, workspace_private.cloud_settings s;
$$;

create function public.grana_file_begin(p_id uuid, p_space_key text, p_bytes bigint, p_gateway_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.files_owner(p_gateway_key); v_key text; v_problem text; f public.workspace_artist_files;
begin
  if p_id is null or coalesce(p_space_key, '') !~ '^[a-z0-9][a-z0-9:_-]{0,63}$' then raise exception 'Solicitud inválida.'; end if;
  v_key := 'grana/artists/' || me || '/' || p_id;
  select * into f from public.workspace_artist_files x where x.id = p_id;
  if f.id is not null then
    if f.owner_id <> me or f.url is not null then raise exception 'El archivo no es de esta cuenta'; end if;
    return jsonb_build_object('ready', true, 'object_key', v_key);
  end if;
  v_problem := workspace_private.files_problem(me, p_bytes);
  if v_problem is not null then raise exception '%', v_problem; end if;
  -- Si la subida se queda a medias, la limpieza borra lo que haya llegado. Al terminar bien, sale de esta lista.
  insert into workspace_private.cloud_purge (public_id, next_at) values (v_key, now() + interval '1 day')
    on conflict (public_id) do update set next_at = excluded.next_at;
  return jsonb_build_object('ready', false, 'object_key', v_key);
end;$$;

create function public.grana_file_finish(p_id uuid, p_space_key text, p_bytes bigint, p_name text, p_mime text, p_gateway_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.files_owner(p_gateway_key); v_key text; v_problem text;
begin
  -- De una en una: dos subidas al mismo tiempo no pueden pasarse juntas del límite.
  perform pg_advisory_xact_lock(hashtextextended('grana-files', 0));
  v_key := 'grana/artists/' || me || '/' || p_id;
  if exists (select 1 from public.workspace_artist_files x where x.id = p_id and x.owner_id = me) then return; end if;
  if not exists (select 1 from workspace_private.cloud_purge q where q.public_id = v_key) then raise exception 'El archivo no llegó. Intenta subirlo otra vez.'; end if;
  v_problem := workspace_private.files_problem(me, p_bytes);
  if v_problem is not null then raise exception '%', v_problem; end if;
  insert into public.workspace_artist_files (id, owner_id, space_key, public_id, resource_type, bytes, name, mime)
    values (p_id, me, p_space_key, v_key, case when p_mime like 'image/%' then 'image' when p_mime ~ '^(audio|video)/' then 'video' else 'raw' end,
      p_bytes, left(coalesce(p_name, ''), 200), left(coalesce(p_mime, ''), 100));
  delete from workspace_private.cloud_purge q where q.public_id = v_key;
end;$$;

-- Qué archivos puede abrir: los suyos, los que alguien subió a su obra y, en una obra compartida, la portada y las versiones.
-- Mismas reglas que workspace_artist_shared_file, que se queda para la app anterior.
create function public.grana_file_open(p_ids uuid[], p_gateway_key text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.files_owner(p_gateway_key);
begin
  if coalesce(cardinality(p_ids), 0) not between 1 and 100 then raise exception 'Solicitud inválida.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'object_key', f.public_id)) from public.workspace_artist_files f
    where f.id = any (p_ids) and f.url is null and (
      f.owner_id = me
      or exists (select 1 from workspace_private.artist_shared_files l where l.file_id = f.id and l.owner_id = me)
      or exists (
        select 1 from workspace_private.artist_shares s join public.workspace_artist_spaces sp on sp.owner_id = s.owner_id and sp.space_key = s.space_key
        where s.user_id = me and s.status in ('invited', 'active')
          and (f.owner_id = s.owner_id or exists (select 1 from workspace_private.artist_shared_files l where l.file_id = f.id and l.owner_id = s.owner_id and l.project_id = s.project_id))
          and (workspace_private.json_find(workspace_private.json_list(sp.data, 'projects'), s.project_id) ->> 'coverId' = f.id::text
            or (s.status = 'active' and workspace_private.json_find(workspace_private.json_list(sp.data, 'versions'), f.id::text) ->> 'projectId' = s.project_id))))), '[]'::jsonb);
end;$$;

-- Limpieza de cada hora. Primero vence lo que cumplió 30 días; luego entrega qué borrar. Lo que falle se reintenta.
create function public.grana_files_purge_claim(p_gateway_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_keys jsonb;
begin
  perform workspace_private.cloud_gate(p_gateway_key);
  perform workspace_private.cloud_expire();
  with picked as (select q.public_id from workspace_private.cloud_purge q
      where q.next_at <= now() and not exists (select 1 from public.workspace_artist_files f where f.public_id = q.public_id) order by q.next_at limit 100 for update skip locked),
    taken as (update workspace_private.cloud_purge q set tries = q.tries + 1, next_at = now() + least(24, q.tries + 1) * interval '1 hour'
      from picked where q.public_id = picked.public_id returning q.public_id)
    select coalesce(jsonb_agg(taken.public_id), '[]'::jsonb) into v_keys from taken;
  return v_keys;
end;$$;
create function public.grana_files_purge_done(p_keys text[], p_gateway_key text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform workspace_private.cloud_gate(p_gateway_key);
  delete from workspace_private.cloud_purge q where q.public_id = any (p_keys);
end;$$;

revoke all on function workspace_private.files_owner(text), workspace_private.files_problem(uuid, bigint) from public, anon, authenticated;
revoke all on function public.grana_files_gateway(), public.grana_file_begin(uuid, text, bigint, text), public.grana_file_finish(uuid, text, bigint, text, text, text), public.grana_file_open(uuid[], text),
  public.grana_files_purge_claim(text), public.grana_files_purge_done(text[], text) from public, anon, authenticated;
grant execute on function public.grana_files_gateway(), public.grana_file_begin(uuid, text, bigint, text), public.grana_file_finish(uuid, text, bigint, text, text, text), public.grana_file_open(uuid[], text) to authenticated;
-- El Worker llama a la limpieza sin sesión de persona; sin su llave no hace nada.
grant execute on function public.grana_files_purge_claim(text), public.grana_files_purge_done(text[], text) to anon;
