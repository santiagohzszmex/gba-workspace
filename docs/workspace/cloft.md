# GBA Cloft en Grana: almacenamiento, papelera y archivos personales (activado en web el 24 de diciembre de 2026)

## Qué hace
- 2 GB por persona para todo Cloft (Grana y Ultramar), con la papelera incluida. Los archivos de los equipos no cuentan ahí.
- Papelera de 30 días: lo quitado del espacio de artista, los documentos de Mi espacio y los diseños de Ultramar.
- Eliminar una tarea borra su foto. Borrar la cuenta borra el espacio de artista, Mi espacio, la papelera y los archivos.
- Tope de toda la app: 10 GB sumando los archivos personales y los de los equipos (`cloud_settings.total_bytes`), para no
  salir de lo gratis de Cloudflare sin que Santiago lo decida.

## Dónde viven las fotos y los audios
Santiago los pasó de Cloudinary a **Cloudflare R2** (23 de diciembre). No había ningún archivo que mover.
- Worker `grana-files` (`cloudflare/grana-files/`) y almacén privado `grana-files`, **aparte** de `workspace-originals`: un
  cambio en lo personal no puede afectar los archivos de los equipos, y cada uno tiene su propia llave.
- Subir: la base revisa cuenta, acceso y espacio; el Worker guarda exactamente lo aprobado (95 MB por archivo) y la base lo
  registra al final. Una subida a medias se limpia sola al día siguiente.
- Abrir: enlaces firmados que vencen (entre 12 y 13 horas), sólo para quien puede ver el archivo, también en obras compartidas.
- Borrar: cada hora el Worker vence la papelera y borra de R2; lo que falle se reintenta.
- Fotos de tareas, ideas, portadas y perfil se reducen en el aparato. Las versiones de una obra suben completas.
- La app de escritorio 2.1.0.1 no sabe usar R2: desde el 24 de diciembre no sube fotos ni audios («se activan pronto»)
  hasta su siguiente versión.

## Pruebas
`tests/gba-cloud-storage.test.mjs` y `tests/grana-files.test.mjs` (dentro de `tests/workspace.test.mjs`),
`tests/cloud-model.test.mjs`, `tests/artist-account-store.test.mjs` y `npm run test:r2-runtime` (workerd y R2 local).

## Cómo se activó (pasos 1 a 6 hechos el 24 de diciembre; faltan el escritorio y el 7)
1. Aplicar `20261224180000_gba_cloud_storage.sql`.
2. Aplicar `20261224181000_grana_files_r2.sql`.
3. Crear el almacén: `npx wrangler r2 bucket create grana-files`.
4. Desplegar el Worker y darle sus dos secretos. La llave se genera al momento, pasa directo a Cloudflare y sólo se
   conserva su huella SHA-256 para la base.
5. Poner `files_url` y `gate_hash` en `workspace_private.cloud_settings` y comprobar con consultas de sólo lectura.
6. Publicar la web. Después, el escritorio.
7. Probar con una cuenta real: foto, audio, otro aparato, papelera y borrado.

`artist-media` (Supabase), la cuenta y los secretos de Cloudinary se quedan hasta que Santiago decida quitarlos.

## Ultramar en la misma cuenta (24 de diciembre, SIN aplicar)
Los 2 GB son por GBA ID en todo GBA (Santiago). `20261224190000_cloft_ultramar.sql`: el acceso a cualquier app de GBA basta
para ver el almacenamiento, `gba_cloud_status().used` da el total y los diseños cuentan contra el mismo límite, con el tamaño
medido por la base. `grana-files` se queda con ese nombre interno; cada app nueva usa su prefijo `<app>/<dueño>/`. Prueba: `tests/cloft-ultramar.test.mjs`. Las fotos de Ultramar en R2 son una
propuesta (su repo, `docs/propuestas/CLOFT_FOTOS.md`); nada está construido.
