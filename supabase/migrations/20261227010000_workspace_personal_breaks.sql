-- Grana · Mi espacio: tus vacaciones, para que tu horario descanse esos días.
-- breaks = lista de { from, to, of }: de qué día a qué día y de qué descansas («school», «work» o «all»); null = no lo dijiste.
-- Los días festivos no se guardan: la app los calcula.
-- Aditiva: una columna opcional en las preferencias de cada quien, con las reglas de acceso que ya tenían (sólo su dueño).
-- Una app anterior sigue funcionando igual. Para dejar de usarla basta con que la web no la lea; no hace falta borrarla.
create function workspace_private.personal_breaks_valid(value jsonb) returns boolean language plpgsql immutable set search_path = pg_catalog, pg_temp as $$
declare item jsonb;
begin
  if value is null then return true; end if;
  if jsonb_typeof(value) <> 'array' then return false; end if;
  if jsonb_array_length(value) > 24 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) <> 'object' then return false; end if;
    if item - array['from', 'to', 'of'] <> '{}'::jsonb
      or coalesce(item ->> 'of', '') not in ('school', 'work', 'all')
      or coalesce(item ->> 'from', '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(item ->> 'to', '') !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
    if make_date(left(item ->> 'to', 4)::int, substr(item ->> 'to', 6, 2)::int, right(item ->> 'to', 2)::int)
      - make_date(left(item ->> 'from', 4)::int, substr(item ->> 'from', 6, 2)::int, right(item ->> 'from', 2)::int) not between 0 and 179 then return false; end if;
  end loop;
  return true;
exception when datetime_field_overflow then return false; -- Una fecha que no existe, como el 31 de febrero.
end $$;
revoke all on function workspace_private.personal_breaks_valid(jsonb) from public;
grant execute on function workspace_private.personal_breaks_valid(jsonb) to authenticated;

alter table public.workspace_personal_preferences
  add column breaks jsonb,
  add constraint workspace_personal_preferences_breaks check (workspace_private.personal_breaks_valid(breaks));
