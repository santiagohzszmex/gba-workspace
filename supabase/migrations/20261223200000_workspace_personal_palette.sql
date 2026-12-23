-- Grana · Mi espacio: los colores que elige cada persona para su espacio.
-- palette = hasta 6 colores '#rrggbb', en el orden en que pintan las tarjetas. Vacío = los colores originales.
-- Aditiva: una columna nueva con valor inicial. No cambia funciones, datos ni reglas de acceso: la fila sigue siendo sólo
-- de su dueño. Las versiones anteriores de la app guardan `home` sin tocar esta columna.
-- Para dejar de usarla basta con que la web no la lea; no hace falta borrarla.
alter table public.workspace_personal_preferences
  add column palette text[] not null default '{}',
  add constraint workspace_personal_preferences_palette check (
    cardinality(palette) <= 6 and coalesce(array_ndims(palette), 1) = 1 and array_position(palette, null) is null
    and (cardinality(palette) = 0 or (array_to_string(palette, ',') ~ '^#[0-9a-f]{6}(,#[0-9a-f]{6})*$'
      -- Un color por elemento: así no pasan dos pegados en el mismo texto.
      and char_length(array_to_string(palette, ',')) = 8 * cardinality(palette) - 1)));
