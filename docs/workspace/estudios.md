# Estudios en Grana

Estado al 25 de diciembre de 2026: **listo en local. Sin aplicar, sin publicar y apagado.**

Cualquier persona con acceso a Grana podrá crear su propio estudio e invitar a su equipo. GIMG sigue igual: su unidad, sus cargos, sus permisos y su forma de invitar no cambian.

## Qué hace

- **Crear un estudio** desde «Agregar un espacio» o desde la bienvenida, para quien eligió «Estudio o equipo creativo». Sólo pide el nombre.
- **Primer día**: elegir la primera producción (publicación, video o diseño) o invitar al equipo.
- **Invitar con GBA ID**: la persona recibe la invitación al abrir Grana y entra sólo si acepta. Después se le asigna su cargo en Integrantes.
- **Cambiar el nombre** (quien tiene permiso de ajustes) y **salirse** (todos menos quien lo creó). Al salirse se quitan cargos y permisos; el trabajo se queda en el estudio.

## Qué protege la base

Migración `20261225172000_workspace_studios.sql`, probada en `tests/workspace-studios.test.mjs`.

- Un estudio no ve nada de otro, ni de GIMG, ni al revés. La prueba usa la cuenta de otro estudio y llama a cada función de la app con los identificadores del primero.
- Nadie queda dentro de un estudio sin aceptar, tampoco por el comando antiguo `member.save`. Quien se salió no puede ser regresado sin una invitación nueva.
- Quien dice «No, gracias» no puede recibir otra invitación del mismo estudio durante 30 días. Máximo 40 invitaciones al día por persona.
- Lo «publicado» en un estudio no aparece en la lista pública. Antes de este cambio habría salido junto a lo de GIMG.
- Crear un estudio no da acceso permanente a Grana: si se quita el acceso, el estudio propio no lo devuelve.

## Límites propuestos (falta que Santiago los confirme)

Viven en `workspace_private.studio_policy` y se cambian sin publicar nada.

| Ajuste | Valor inicial | Qué significa |
|---|---|---|
| `open` | apagado | Si se pueden crear estudios |
| `team_enters` | apagado | Si la gente invitada entra a Grana sin pasar por la lista de espera |
| `per_person` | 1 | Estudios por persona |
| `members_max` | 15 | Integrantes por estudio, con las invitaciones sin responder |
| `storage_bytes` | 1 GB | Archivos por estudio |
| `storage_total` | 4 GB | Archivos entre todos los estudios, para que GIMG siempre tenga lugar |

Los archivos de los estudios viven en el mismo almacén privado que GIMG, con su propio límite. No cuentan en el Cloft de nadie.

## Orden para publicar (cada paso con autorización de Santiago)

1. Migraciones, en orden: lista de espera, avisos, estudios.
2. Comprobar en producción, sólo lectura, que GIMG conserva su contexto, sus cargos y su permiso de subir archivos.
3. Web.
4. Encender `open`. Decidir aparte `team_enters`.
5. Escritorio, en una versión nueva.

La web funciona igual que hoy mientras la migración no exista o siga apagada.

## Pendiente

- **Borrado completo de un estudio.** Si quien lo creó borra su cuenta, el estudio pasa a otra persona de Dirección. Si no queda nadie, se cierra, pierde su nombre y nadie puede entrar, pero sus documentos y archivos siguen guardados. Falta borrarlos de verdad y decirlo así en el aviso de privacidad.
- **Cerrar o pasar un estudio a otra persona** desde la app.
- **Reportar o bloquear**: espera la decisión de Santiago.
- Aviso en el celular al recibir una invitación. Hoy se ve al abrir o actualizar Grana.
- Prueba con dos cuentas reales.

## Demostración

`?workspace-preview=1&estudios=1&perfiles=student` (crear desde el menú de espacios, con una invitación de ejemplo) y `?workspace-preview=1&estudios=1&perfiles=studio&sin-equipo=1` (bienvenida). El GBA ID que encuentra la demo es `cuentaprueba`.
