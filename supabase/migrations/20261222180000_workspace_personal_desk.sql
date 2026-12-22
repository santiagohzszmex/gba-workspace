-- Grana · Mi espacio: el inicio como escritorio.
-- Cada widget del inicio puede guardar, además de su nombre y su tamaño, su lugar en la cuadrícula:
-- home = [{"id":"focus","size":"medium","x":0,"y":0,"w":14,"h":10}, …]. Lo guardado antes (sólo id y size) sigue siendo válido.
-- Aditiva: una función nueva y el disparador de preferencias apunta a ella. No cambia tablas, datos, reglas de acceso ni
-- `personal_space_guard()`, que sigue cuidando tareas, documentos y materias.
-- Para volver atrás: `create or replace trigger workspace_personal_preferences_guard … execute function workspace_private.personal_space_guard()`.
create function workspace_private.personal_home_guard() returns trigger language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then raise exception 'Sólo puedes crear elementos en tu espacio personal'; end if;
    new.revision := 1; new.created_at := now(); new.updated_at := now();
  else
    if new.owner_id is distinct from old.owner_id or new.created_at is distinct from old.created_at or new.space_kind is distinct from old.space_kind then
      raise exception 'No se puede cambiar el dueño, el espacio ni la fecha de creación';
    end if;
    new.revision := old.revision + 1; new.updated_at := now();
  end if;
  if new.home is null then return new; end if;
  -- Por pasos: cada revisión supone que la anterior pasó.
  if jsonb_typeof(new.home) <> 'array' then
    raise exception 'Revisa el inicio: debe ser una lista de widgets';
  end if;
  if jsonb_array_length(new.home) > 20 or exists (
    select 1 from jsonb_array_elements(new.home) item where jsonb_typeof(item) <> 'object'
  ) then raise exception 'Revisa el inicio: hasta 20 widgets, cada uno con su nombre y un tamaño'; end if;
  if exists (
    select 1 from jsonb_array_elements(new.home) item
    where jsonb_typeof(item->'id') is distinct from 'string' or (item->>'id') !~ '^[a-z]{1,24}$'
       or coalesce(item->>'size', '') not in ('small', 'medium', 'large')
       -- Con lugar o sin lugar, pero completo: nada de medias posiciones ni datos de más.
       or not ((select count(*) from jsonb_object_keys(item)) = 2
            or ((select count(*) from jsonb_object_keys(item)) = 6 and item ?& array['x', 'y', 'w', 'h']))
  ) or (select count(distinct item->>'id') from jsonb_array_elements(new.home) item) <> jsonb_array_length(new.home)
  then raise exception 'Revisa el inicio: cada widget necesita su nombre y un tamaño (chico, mediano o grande)'; end if;
  if exists (
    select 1 from jsonb_array_elements(new.home) item, unnest(array['x', 'y', 'w', 'h']) side
    where item ? 'x' and (jsonb_typeof(item->side) <> 'number' or (item->>side) !~ '^[0-9]{1,4}$')
  ) then raise exception 'Revisa el inicio: el lugar de cada widget va en números enteros'; end if;
  if exists (
    select 1 from jsonb_array_elements(new.home) item
    where item ? 'x' and ((item->>'w')::int not between 1 and 24 or (item->>'x')::int + (item->>'w')::int > 24
       or (item->>'h')::int not between 1 and 40 or (item->>'y')::int > 2000)
  ) then raise exception 'Revisa el inicio: un widget queda fuera del escritorio'; end if;
  return new;
end;$$;
revoke all on function workspace_private.personal_home_guard() from public, anon, authenticated;

create or replace trigger workspace_personal_preferences_guard before insert or update on public.workspace_personal_preferences
  for each row execute function workspace_private.personal_home_guard();
