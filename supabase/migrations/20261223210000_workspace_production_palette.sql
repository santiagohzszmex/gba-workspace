-- Grana · Estudios: cada producción lleva sus colores, y los ve todo el equipo que puede abrirla.
-- palette = hasta 6 colores '#rrggbb' en orden. Vacío = los colores originales.
-- Los cambia quien ya puede editar la producción ('project.update'). No sube la revisión: cambiar de color no debe chocar
-- con alguien que esté editando el nombre o las fechas. Aditiva: una columna con valor inicial y una función nueva.
-- Para detenerla: revoke execute on function public.workspace_production_palette(uuid,text[]) from authenticated.
set lock_timeout='5s';
alter table public.workspace_projects
  add column palette text[] not null default '{}',
  add constraint workspace_projects_palette check (
    cardinality(palette) <= 6 and coalesce(array_ndims(palette), 1) = 1 and array_position(palette, null) is null
    and (cardinality(palette) = 0 or (array_to_string(palette, ',') ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6})*$'
      and char_length(array_to_string(palette, ',')) = 8 * cardinality(palette) - 1)));

create function public.workspace_production_palette(p_project_id uuid, p_palette text[]) returns text[]
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare p public.workspace_projects;
begin
  select * into p from public.workspace_projects where id = p_project_id for update;
  if p.id is null then raise exception 'Producción no encontrada'; end if;
  perform workspace_private.require('project.update', p.unit_id, p.id);
  perform workspace_private.require_open_project(p.id);
  if p.palette is distinct from p_palette then
    update public.workspace_projects set palette = p_palette where id = p.id;
    perform workspace_private.log(p.unit_id, p.id, null, null, 'project.palette', p.id, jsonb_build_object('palette', p_palette));
  end if;
  return p_palette;
end;$$;
revoke all on function public.workspace_production_palette(uuid, text[]) from public, anon;
grant execute on function public.workspace_production_palette(uuid, text[]) to authenticated;
