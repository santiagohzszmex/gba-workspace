-- GBA Cloft · Ultramar comparte la misma cuenta de almacenamiento: su acceso basta para ver «Almacenamiento» y los
-- diseños respetan el mismo límite por persona. Aditiva; no cambia ni borra lo guardado.
set lock_timeout = '5s';

-- Antes sólo aceptaba Grana. Cada quien sigue viendo únicamente lo suyo.
create or replace function workspace_private.cloud_me()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if not (public.gba_has_app_access('grana') or public.gba_has_app_access('ultramar')) then
    raise exception 'Tu cuenta todavía no tiene acceso a Grana ni a Ultramar.' using errcode = '42501';
  end if;
  return (select auth.uid());
end;$$;

-- Un diseño que crece cuenta contra los 2 GB. El tamaño lo mide la base: lo que declare la app no puede ser menor.
-- Achicar, quitar o restaurar un diseño siempre se puede, aunque la cuenta esté llena.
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
