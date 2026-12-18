-- Grana · Acceso a la beta: GBA ID sugeridos mientras se escribe (sólo el dueño de la plataforma).
-- Aditiva: una función nueva de sólo lectura. No cambia tablas, reglas ni quién tiene acceso.
-- Busca por GBA ID o por nombre público, sin distinguir mayúsculas; primero lo que empieza igual. Máximo 8.
create function public.gba_app_access_suggest(p_query text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp as $$
declare q text; pattern text;
begin
  perform workspace_private.require('platform.manage', null);
  q := lower(btrim(regexp_replace(btrim(coalesce(p_query, '')), '^@+', '')));
  if char_length(q) < 2 or char_length(q) > 64 then return '[]'::jsonb; end if;
  pattern := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return coalesce((
    select jsonb_agg(jsonb_build_object('handle', s.nombre, 'name', s.public_name,
      'grana', workspace_private.has_app_access(s.id, 'grana'), 'ultramar', workspace_private.has_app_access(s.id, 'ultramar'))
      order by s.rank, lower(s.nombre))
    from (
      select u.id, u.nombre, nullif(btrim(coalesce(u.nombre_publico, '')), '') as public_name,
        case when lower(btrim(u.nombre)) = q then 0
             when lower(btrim(u.nombre)) like pattern || '%' then 1
             when lower(coalesce(u.nombre_publico, '')) like pattern || '%' then 2
             else 3 end as rank
      from public.usuarios u
      where btrim(coalesce(u.nombre, '')) <> ''
        and (lower(u.nombre) like '%' || pattern || '%' or lower(coalesce(u.nombre_publico, '')) like '%' || pattern || '%')
      order by rank, lower(u.nombre)
      limit 8
    ) s
  ), '[]'::jsonb);
end;$$;
revoke all on function public.gba_app_access_suggest(text) from public, anon;
grant execute on function public.gba_app_access_suggest(text) to authenticated;
