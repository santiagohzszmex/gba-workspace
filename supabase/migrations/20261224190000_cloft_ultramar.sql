-- GBA Cloft · Los 2 GB son por GBA ID en todo GBA, no por app. El acceso a cualquier app de GBA basta para ver el
-- almacenamiento, el total sale de la base y los diseños de Ultramar respetan el mismo límite. Aditiva; no borra nada.
set lock_timeout = '5s';

-- Antes sólo aceptaba Grana. La lista de apps es app_access_policy: una app nueva entra sola al agregarse ahí.
-- Cada quien sigue viendo únicamente lo suyo.
create or replace function workspace_private.cloud_me()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if not exists (select 1 from workspace_private.app_access_policy p where workspace_private.has_app_access((select auth.uid()), p.app)) then
    raise exception 'Tu cuenta todavía no tiene acceso a las apps de GBA.' using errcode = '42501';
  end if;
  return (select auth.uid());
end;$$;

-- «used»: el total de la persona en todo GBA, contando la papelera. Las apps muestran este número y no suman por su cuenta;
-- así, cuando llegue otra app, sólo cambia cloud_usage.
create or replace function public.gba_cloud_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.cloud_me();
begin
  return workspace_private.cloud_usage(me) || jsonb_build_object(
    'used', workspace_private.cloud_used(me),
    'limit', (select p.account_bytes from workspace_private.artist_storage_policy p),
    'designs', (select count(*) from public.gloud_documentos g where g.owner_id = me and g.deleted_at is null),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'key', x.space_key, 'app', x.app, 'kind', x.kind, 'name', x.name, 'bytes', x.bytes, 'removedAt', x.removed_at) order by x.removed_at desc)
      from (select t.id, t.space_key, 'grana' as app, t.kind, t.name, t.bytes, t.removed_at from workspace_private.cloud_trash t where t.owner_id = me and t.removed_at > now() - interval '30 days'
        union all select g.id::text, '', 'ultramar', 'design', g.titulo, g.bytes, g.deleted_at from public.gloud_documentos g where g.owner_id = me and g.deleted_at > now() - interval '30 days') x), '[]'::jsonb));
end;$$;

-- Un diseño que crece cuenta contra los 2 GB. El tamaño lo mide la base: lo que declare la app no puede ser menor.
-- Achicar, quitar o restaurar un diseño siempre se puede, aunque la cuenta esté llena.
-- Ultramar reconoce estos avisos por su texto («espacio en tu cuenta», «demasiado grande»): no cambiarlos sin avisarle.
create function workspace_private.cloud_design_space()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_real integer := octet_length(new.contenido::text); v_before integer := 0; v_limit bigint;
begin
  -- La base escribe el contenido con más espacios que la app: 3 MB aquí dejan pasar cualquier diseño de hasta 2 MB.
  if v_real > 3000000 then raise exception 'Este diseño es demasiado grande para guardarlo en tu cuenta.' using errcode = 'P0001'; end if;
  new.bytes := least(2000000, greatest(new.bytes, v_real));
  if tg_op = 'UPDATE' then v_before := old.bytes; end if;
  if new.bytes <= v_before then return new; end if;
  -- El mismo turno que las fotos y los audios: dos guardados a la vez no se pasan juntos del límite.
  perform pg_advisory_xact_lock(hashtextextended('grana-files', 0));
  select p.account_bytes into v_limit from workspace_private.artist_storage_policy p;
  if workspace_private.cloud_used(new.owner_id) - v_before + new.bytes > v_limit then
    raise exception 'Ya no te queda espacio en tu cuenta.' using errcode = 'P0001';
  end if;
  return new;
end;$$;
revoke all on function workspace_private.cloud_design_space() from public, anon, authenticated;
create trigger gloud_documentos_espacio before insert or update of contenido, bytes on public.gloud_documentos
  for each row execute function workspace_private.cloud_design_space();
