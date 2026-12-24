-- GBA Cloft · Almacenamiento de cada cuenta: cuánto ocupa, límite de 2 GB y papelera de 30 días.
-- Aditiva: tablas, funciones y disparadores nuevos. La única función que cambia es la que consulta el servidor antes de
-- subir un archivo; la anterior se conserva en workspace_private.
-- La papelera la llena la base al guardar: lo que estaba en el espacio y ya no está, espera 30 días. Así funciona igual
-- en la web y en el escritorio, y si algo vuelve («Deshacer» o «Restaurar») sale de la papelera sin hacer nada más.
set lock_timeout = '5s';

create table workspace_private.cloud_trash (
  owner_id uuid not null references auth.users (id) on delete cascade,
  space_key text not null,
  id text not null check (char_length(id) between 1 and 64),
  kind text not null check (kind in ('document', 'idea', 'version', 'cover', 'photo', 'file', 'personal')),
  name text not null default '',
  item jsonb not null default '{}'::jsonb,
  bytes bigint not null default 0,
  removed_at timestamptz not null default now(),
  primary key (owner_id, space_key, id)
);
create index cloud_trash_removed on workspace_private.cloud_trash (removed_at);

-- Archivos que ya no son de nadie y faltan por borrar del almacén. Sin dueño: sólo su nombre interno.
create table workspace_private.cloud_purge (
  public_id text primary key,
  tries integer not null default 0,
  next_at timestamptz not null default now()
);
create table workspace_private.cloud_settings (
  id boolean primary key default true check (id),
  files_url text check (files_url ~ '^https://[a-z0-9.-]+\.workers\.dev$'),
  gate_hash bytea, -- Huella de la llave del Worker; la llave nunca está en la base.
  total_bytes bigint not null default 10000000000 check (total_bytes > 0) -- Tope de toda la app.
);
insert into workspace_private.cloud_settings (id) values (true);
alter table workspace_private.cloud_trash enable row level security;
alter table workspace_private.cloud_purge enable row level security;
alter table workspace_private.cloud_settings enable row level security;
revoke all on table workspace_private.cloud_trash, workspace_private.cloud_purge, workspace_private.cloud_settings from public, anon, authenticated;

-- Al guardar el espacio de artista: lo que se quitó pasa a la papelera y lo que volvió sale de ella.
create function workspace_private.cloud_trash_space()
returns trigger language plpgsql security definer set search_path = '' as $$
declare part record; v_ids text[]; v_old text; v_new text; f record; project jsonb;
begin
  if new.data = old.data then return null; end if;
  for part in select * from (values ('documents', 'document'), ('ideas', 'idea'), ('versions', 'version')) p (list, kind) loop
    select coalesce(array_agg(e.value ->> 'id') filter (where e.value ->> 'id' is not null), '{}') into v_ids
      from jsonb_array_elements(workspace_private.json_list(new.data, part.list)) e;
    delete from workspace_private.cloud_trash t where t.owner_id = new.owner_id and t.space_key = new.space_key and t.kind = part.kind and t.id = any (v_ids);
    insert into workspace_private.cloud_trash (owner_id, space_key, id, kind, name, item, bytes)
      select distinct on (e.value ->> 'id') new.owner_id, new.space_key, e.value ->> 'id', part.kind,
        left(coalesce(nullif(btrim(e.value ->> 'title'), ''), nullif(btrim(e.value ->> 'text'), ''), e.value -> 'file' ->> 'name', ''), 160), e.value,
        octet_length(e.value::text) + coalesce((select x.bytes from public.workspace_artist_files x where x.owner_id = new.owner_id and x.id::text = e.value ->> 'id'), 0)
      from jsonb_array_elements(workspace_private.json_list(old.data, part.list)) e
      where char_length(e.value ->> 'id') between 1 and 64 and e.value ->> 'id' <> all (v_ids)
        -- Un documento que se abrió y se quitó sin escribir nada no se guarda.
        and not (part.kind = 'document' and btrim(coalesce(e.value ->> 'title', '')) = '' and position('"text":' in e.value::text) = 0)
      on conflict (owner_id, space_key, id) do update set kind = excluded.kind, name = excluded.name, item = excluded.item, bytes = excluded.bytes, removed_at = now();
  end loop;

  -- Portada y foto del espacio: el archivo se quedó sin lugar (se cambió o se quitó).
  if not exists (select 1 from public.workspace_artist_files x where x.owner_id = new.owner_id and x.space_key = new.space_key) then return null; end if;
  v_old := old.data::text; v_new := new.data::text;
  for f in select x.* from public.workspace_artist_files x where x.owner_id = new.owner_id and x.space_key = new.space_key loop
    if position(f.id::text in v_new) > 0 then
      delete from workspace_private.cloud_trash t where t.owner_id = new.owner_id and t.space_key = new.space_key and t.id = f.id::text and t.kind in ('cover', 'photo', 'file');
    elsif position(f.id::text in v_old) > 0 then
      select e.value into project from jsonb_array_elements(workspace_private.json_list(old.data, 'projects')) e where e.value ->> 'coverId' = f.id::text limit 1;
      insert into workspace_private.cloud_trash (owner_id, space_key, id, kind, name, item, bytes)
        values (new.owner_id, new.space_key, f.id::text,
          case when project is not null then 'cover' when old.data -> 'profile' ->> 'imageId' = f.id::text then 'photo' else 'file' end,
          left(coalesce(project ->> 'title', f.name, ''), 160),
          case when project is not null then jsonb_build_object('projectId', project ->> 'id') else '{}'::jsonb end, f.bytes)
        on conflict (owner_id, space_key, id) do nothing; -- Una idea o una versión ya entró completa arriba.
    end if;
  end loop;
  return null;
end;$$;
create trigger workspace_artist_spaces_trash after update of data on public.workspace_artist_spaces
  for each row execute function workspace_private.cloud_trash_space();

-- Mi espacio: un documento que se elimina espera en la misma papelera.
create function workspace_private.cloud_trash_personal()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if btrim(old.title) = '' and position('"text":' in old.content::text) = 0 then return null; end if;
  if not exists (select 1 from auth.users u where u.id = old.owner_id) then return null; end if;
  insert into workspace_private.cloud_trash (owner_id, space_key, id, kind, name, item, bytes)
    values (old.owner_id, 'mi-espacio', old.id::text, 'personal', old.title, to_jsonb(old), octet_length(old.content::text))
    on conflict (owner_id, space_key, id) do update set name = excluded.name, item = excluded.item, bytes = excluded.bytes, removed_at = now();
  return null;
end;$$;
create trigger workspace_personal_documents_trash after delete on public.workspace_personal_documents
  for each row execute function workspace_private.cloud_trash_personal();

-- Un archivo que sale del registro se borra después del almacén (lo hace el Worker «grana-files»).
create function workspace_private.cloud_queue_file()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into workspace_private.cloud_purge (public_id) values (old.public_id) on conflict (public_id) do update set next_at = now();
  return null;
end;$$;
create trigger workspace_artist_files_purge after delete on public.workspace_artist_files
  for each row execute function workspace_private.cloud_queue_file();

-- La foto de una tarea lleva el mismo id que su tarea. Eliminar la tarea no se puede deshacer, así que su foto se va con ella.
create function workspace_private.cloud_drop_task_photo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.workspace_artist_files f where f.id = old.id and f.owner_id = old.owner_id and f.space_key = 'mi-espacio';
  return null;
end;$$;
create trigger workspace_personal_tasks_photo after delete on public.workspace_personal_tasks
  for each row execute function workspace_private.cloud_drop_task_photo();

-- Borrar para siempre. Sólo toca lo que está en la papelera de esa cuenta; un archivo que siga en uso no se borra.
create function workspace_private.cloud_forget(p_owner uuid, p_ids text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_ids text[]; v_count integer; v_designs integer;
begin
  with gone as (delete from workspace_private.cloud_trash t where t.owner_id = p_owner and t.id = any (p_ids) returning t.id)
    select coalesce(array_agg(gone.id), '{}'), count(*) into v_ids, v_count from gone;
  delete from public.workspace_artist_files f where f.owner_id = p_owner and f.id::text = any (v_ids)
    and not exists (select 1 from public.workspace_artist_spaces s where s.owner_id = p_owner and position(f.id::text in s.data::text) > 0)
    and not exists (select 1 from workspace_private.cloud_trash t where t.owner_id = p_owner and t.id = f.id::text);
  delete from public.gloud_documentos g where g.owner_id = p_owner and g.deleted_at is not null and g.id::text = any (p_ids);
  get diagnostics v_designs = row_count;
  return v_count + v_designs;
end;$$;

-- Lo que cumplió 30 días.
create function workspace_private.cloud_expire()
returns integer language plpgsql security definer set search_path = '' as $$
declare old_rows record; v_total integer := 0;
begin
  for old_rows in select x.owner_id, array_agg(x.id) as ids from (
      select t.owner_id, t.id from workspace_private.cloud_trash t where t.removed_at <= now() - interval '30 days'
      union all select g.owner_id, g.id::text from public.gloud_documentos g where g.deleted_at <= now() - interval '30 days') x group by x.owner_id loop
    v_total := v_total + workspace_private.cloud_forget(old_rows.owner_id, old_rows.ids);
  end loop;
  -- Una foto que terminó de subir cuando su tarea ya no existía.
  delete from public.workspace_artist_files f where f.space_key = 'mi-espacio' and f.created_at <= now() - interval '1 day'
    and not exists (select 1 from public.workspace_personal_tasks t where t.id = f.id and t.owner_id = f.owner_id);
  return v_total;
end;$$;

-- Cuánto ocupa una cuenta. Los archivos del equipo cuentan para el estudio, no aquí.
create function workspace_private.cloud_usage(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'grana', coalesce((select sum(f.bytes) from public.workspace_artist_files f where f.owner_id = p_owner
        and not exists (select 1 from workspace_private.cloud_trash t where t.owner_id = p_owner and t.id = f.id::text)), 0)
      + coalesce((select sum(octet_length(s.data::text)) from public.workspace_artist_spaces s where s.owner_id = p_owner), 0)
      + coalesce((select sum(octet_length(d.content::text)) from public.workspace_personal_documents d where d.owner_id = p_owner), 0),
    'ultramar', coalesce((select sum(g.bytes) from public.gloud_documentos g where g.owner_id = p_owner and g.deleted_at is null), 0),
    'trash', coalesce((select sum(t.bytes) from workspace_private.cloud_trash t where t.owner_id = p_owner), 0)
      + coalesce((select sum(g.bytes) from public.gloud_documentos g where g.owner_id = p_owner and g.deleted_at is not null), 0));
$$;
create function workspace_private.cloud_used(p_owner uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select sum(e.value::numeric)::bigint from jsonb_each_text(workspace_private.cloud_usage(p_owner)) e;
$$;
revoke all on function workspace_private.cloud_trash_space(), workspace_private.cloud_trash_personal(), workspace_private.cloud_drop_task_photo(), workspace_private.cloud_queue_file(), workspace_private.cloud_forget(uuid, text[]),
  workspace_private.cloud_expire(), workspace_private.cloud_usage(uuid), workspace_private.cloud_used(uuid) from public, anon, authenticated;

create function workspace_private.cloud_me()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if not public.gba_has_app_access('grana') then raise exception 'Tu cuenta todavía no tiene acceso a Grana.' using errcode = '42501'; end if;
  return (select auth.uid());
end;$$;
revoke all on function workspace_private.cloud_me() from public, anon, authenticated;

-- Lo que ve cada quien en «Almacenamiento»: sólo lo suyo. El contenido de cada cosa se pide aparte, al restaurarla.
create function public.gba_cloud_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.cloud_me();
begin
  return workspace_private.cloud_usage(me) || jsonb_build_object(
    'limit', (select p.account_bytes from workspace_private.artist_storage_policy p),
    'designs', (select count(*) from public.gloud_documentos g where g.owner_id = me and g.deleted_at is null),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'key', x.space_key, 'app', x.app, 'kind', x.kind, 'name', x.name, 'bytes', x.bytes, 'removedAt', x.removed_at) order by x.removed_at desc)
      from (select t.id, t.space_key, 'grana' as app, t.kind, t.name, t.bytes, t.removed_at from workspace_private.cloud_trash t where t.owner_id = me and t.removed_at > now() - interval '30 days'
        union all select g.id::text, '', 'ultramar', 'design', g.titulo, g.bytes, g.deleted_at from public.gloud_documentos g where g.owner_id = me and g.deleted_at > now() - interval '30 days') x), '[]'::jsonb));
end;$$;

-- Lo guardado de una cosa de la papelera, para regresarla a su lugar. Al guardar el espacio con ella, sale sola de aquí.
create function public.gba_cloud_trash_item(p_key text, p_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.cloud_me(); v_item jsonb;
begin
  select jsonb_build_object('kind', t.kind, 'item', t.item) into v_item from workspace_private.cloud_trash t
    where t.owner_id = me and t.space_key = p_key and t.id = p_id and t.removed_at > now() - interval '30 days';
  if v_item is null then raise exception 'Esto ya no está en la papelera.' using errcode = 'P0002'; end if;
  return v_item;
end;$$;

create function public.gba_cloud_restore_personal(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.cloud_me(); v_item jsonb;
begin
  delete from workspace_private.cloud_trash t where t.owner_id = me and t.space_key = 'mi-espacio' and t.id = p_id::text and t.removed_at > now() - interval '30 days' returning t.item into v_item;
  if v_item is null then raise exception 'Esto ya no está en la papelera.' using errcode = 'P0002'; end if;
  insert into public.workspace_personal_documents (id, owner_id, space_kind, title, subject, content)
    values (p_id, me, v_item ->> 'space_kind', v_item ->> 'title', v_item ->> 'subject', v_item -> 'content') on conflict (id) do nothing;
end;$$;

create function public.gba_cloud_restore_design(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.cloud_me();
begin
  if (select count(*) from public.gloud_documentos g where g.owner_id = me and g.deleted_at is null) >= 500 then
    raise exception 'Llegaste al máximo de 500 diseños. Quita alguno en Ultramar.' using errcode = 'P0001';
  end if;
  update public.gloud_documentos g set deleted_at = null where g.id = p_id and g.owner_id = me and g.deleted_at > now() - interval '30 days';
  if not found then raise exception 'Esto ya no está en la papelera.' using errcode = 'P0002'; end if;
end;$$;

create function public.gba_cloud_forget(p_ids text[])
returns integer language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(cardinality(p_ids), 0) not between 1 and 2000 then raise exception 'Datos no válidos'; end if;
  return workspace_private.cloud_forget(workspace_private.cloud_me(), p_ids);
end;$$;
revoke all on function public.gba_cloud_status(), public.gba_cloud_trash_item(text, text), public.gba_cloud_restore_personal(uuid), public.gba_cloud_restore_design(uuid), public.gba_cloud_forget(text[]) from public, anon;
grant execute on function public.gba_cloud_status(), public.gba_cloud_trash_item(text, text), public.gba_cloud_restore_personal(uuid), public.gba_cloud_restore_design(uuid), public.gba_cloud_forget(text[]) to authenticated;

-- El límite: 2 GB por persona, contando todo Cloft y la papelera. Lo revisa el servidor antes y después de cada subida.
alter function public.workspace_artist_media_policy(uuid) set schema workspace_private;
alter function workspace_private.workspace_artist_media_policy(uuid) rename to artist_media_policy_before_cloud;
revoke all on function workspace_private.artist_media_policy_before_cloud(uuid) from public, anon, authenticated, service_role;
create function public.workspace_artist_media_policy(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select workspace_private.artist_media_policy_before_cloud(p_owner)
    || jsonb_build_object('used_bytes', workspace_private.cloud_used(p_owner));
$$;
revoke all on function public.workspace_artist_media_policy(uuid) from public, anon, authenticated;
grant execute on function public.workspace_artist_media_policy(uuid) to service_role;
update workspace_private.artist_storage_policy set account_bytes = 2000000000, updated_at = now();

-- Borrar la cuenta borra también lo personal de Grana: espacio de artista, Mi espacio, archivos y papelera. El borrado de
-- GBA ID es suave (la fila de auth.users se queda), así que los «on delete cascade» no alcanzan.
create function workspace_private.cloud_erase_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare s workspace_private.artist_shares; person jsonb;
begin
  delete from public.workspace_artist_files where owner_id = new.user_id;
  delete from public.workspace_artist_spaces where owner_id = new.user_id;
  delete from workspace_private.artist_shares where owner_id = new.user_id;
  -- En las obras de otros artistas aparece como que salió, igual que si lo hubiera hecho desde la app.
  for s in select * from workspace_private.artist_shares x where x.user_id = new.user_id and x.status in ('invited', 'active') loop
    update workspace_private.artist_shares set status = 'left', answered_at = now() where id = s.id;
    select workspace_private.json_find(workspace_private.json_list(x.data, 'collaborators'), s.person_id) into person
      from public.workspace_artist_spaces x where x.owner_id = s.owner_id and x.space_key = s.space_key;
    if person is not null then
      update public.workspace_artist_spaces set data = jsonb_set(data, '{collaborators}', workspace_private.json_put(data -> 'collaborators', person || '{"status":"left"}'::jsonb))
        where owner_id = s.owner_id and space_key = s.space_key;
    end if;
  end loop;
  delete from public.workspace_personal_tasks where owner_id = new.user_id;
  delete from public.workspace_personal_documents where owner_id = new.user_id;
  delete from workspace_private.cloud_trash where owner_id = new.user_id; -- Después de los documentos: al borrarse pasan por ahí.
  delete from public.workspace_personal_subjects where owner_id = new.user_id;
  delete from public.workspace_personal_preferences where owner_id = new.user_id;
  return null;
end;$$;
revoke all on function workspace_private.cloud_erase_account() from public, anon, authenticated;
create trigger accounts_erase_cloud after insert or update of reason on workspace_private.accounts
  for each row when (new.reason = 'deleted') execute function workspace_private.cloud_erase_account();

-- Lo que sólo puede pedir el Worker de archivos, con su llave.
create function workspace_private.cloud_gate(p_secret text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from workspace_private.cloud_settings s where s.gate_hash = sha256(convert_to(coalesce(p_secret, ''), 'UTF8'))) then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
end;$$;
revoke all on function workspace_private.cloud_gate(text) from public, anon, authenticated;
