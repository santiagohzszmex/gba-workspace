# Segunda llave del GBA ID en la entrada de Workspace

11 de diciembre de 2026. Sin publicar, en la rama `claude/espacio-personal`.

## Qué es

El servidor del GBA ID vive en VISTA (rama `claude/gba-id-segunda-llave`) y la página de cuenta en gba.software/id (rama `claude/gba-id` de GBA-Site). El plan completo está en `~/GBA-Site/docs/plataforma/ayuda-privacidad-recuperacion.md`.

Lo que decidió Santiago:

- El PIN se queda y no se piden correo, teléfono ni otros datos.
- El PIN abre los aparatos de confianza. En un aparato nuevo se pide el PIN más una segunda llave:
  - la tarjeta de recuperación (5 palabras que genera GBA);
  - una llave de acceso (passkey), opcional y todavía sin construir;
  - la aprobación desde otro aparato donde ya hay sesión.

## Qué cambió en Workspace

| Archivo | Cambio |
|---|---|
| `src/auth/identityRequest.mjs` | El aparato sigue siendo fijo (`gba-id-device`). Ahora manda su nombre (`label`, por ejemplo «iPhone · Safari»). Un rechazo conserva `second_key_required` y `retry_after`. Agrega la tarjeta (`card`) y la aprobación (`approval_request` y `approval_check`). |
| `src/auth/identityGateway.js` | Funciones para la tarjeta y la aprobación. La sesión aprobada se guarda igual que antes. |
| `src/auth/workspaceIdentity.mjs` | Entrar con la tarjeta cuando el aparato es nuevo. Crear cuenta con la tarjeta generada. Si el servidor todavía no genera tarjetas, se elige una frase como antes. |
| `src/workspace/WorkspaceAuth.jsx` | Las pantallas «Confirma que eres tú» (campo de la tarjeta y «Aprobar desde otro aparato»), «Apruébalo desde otro aparato» (código y espera) y la tarjeta al crear cuenta, con los botones «Copiar» y «Otra tarjeta». |

Las acciones de cuenta (ver aparatos, aprobar, quitar un aparato, hacer una tarjeta nueva) no se duplican: el código remite a gba.software/id, a la sección «Aprobar un aparato nuevo».

`src/context/AuthContext.jsx` no se tocó. El cambio toca `WorkspaceAuth.jsx`, así que al publicar pasa por la aceptación de identidad completa.

## Funciona con el servidor de hoy y con el nuevo

- **Servidor actual (publicado):** no genera tarjetas, así que el registro muestra «Elige una frase de recuperación» como siempre. Acepta `label` sin problema. Nunca pide la segunda llave.
- **Servidor nuevo con la segunda llave apagada (modo aprendizaje):** igual que hoy, pero con tarjeta al crear cuenta.
- **Servidor nuevo con la segunda llave encendida:** un aparato nuevo ve «Confirma que eres tú».

La segunda llave no debe encenderse en producción hasta que esta versión de Workspace esté publicada. Esa condición quedó anotada en el plan del GBA ID.

## Pruebas

- `tests/gba-id-second-key-interface.test.mjs`: 47 comprobaciones. Cubren:
  - el formulario y el nombre del aparato;
  - el aparato fijo;
  - las respuestas del servidor nuevo y del actual, incluidas las que no son JSON;
  - la tarjeta, con la frase elegida como respaldo;
  - la aprobación (esperando, aprobada o rechazada);
  - las pantallas.
- Se suma a `test:workspace`. `test:workspace`, `test:desktop`, `web:build` y `workspace:build` pasan.
- **Prueba de punta a punta (11 de diciembre)** con el servidor real del GBA ID (VISTA, copia de trabajo de la rama) sobre una base PGlite local y la segunda llave encendida:
  - crear cuenta con la tarjeta generada y «Otra tarjeta» (200, con sesión);
  - el aparato nuevo pide la segunda llave;
  - aprobar desde otro aparato: el código «XEF 7WQ», 202 mientras espera y 200 al aprobarlo con `approve`;
  - entrar con la tarjeta escrita con mayúsculas y comas (200);
  - una tarjeta equivocada da 401 y su mensaje;
  - el nombre del aparato llegó como «Mac · Chrome»;
  - sin desbordes a 375 px.

  Con datos de relleno, Supabase no puede guardar la sesión, así que la pantalla termina en «No pudimos guardar la sesión». Lo que se comprobó es que el servidor entregó la sesión. Entrar de verdad hasta Workspace no se ha probado.
- Configuración `workspace-gba-id-local` (puerto 1440) en `.claude/launch.json`, que no está en git. Apunta a `http://localhost:4175/api/gba-id`, donde corre una copia de `scripts/gba-id-local.mjs` de VISTA con este origen permitido.

## Falta

- La llave de acceso (passkey) en la entrada, cuando VISTA la tenga.
- Probar esta entrada con la base real. Según el chat de GBA, el GBA ID nuevo está en producción desde el 12 de diciembre (migración `20261212150841_gba_id_trusted_devices`, VISTA `27c1fd4`), con la segunda llave apagada.
- Santiago pidió el 12 de diciembre dejar Workspace como está por ahora: no se agregan el aviso inmediato de PIN débil ni la comprobación de dos palabras. El servidor ya rechaza los PIN comunes y su mensaje aparece al enviar el formulario (revisado en el código de `main`, no en el sitio).
- Publicar: primero esta web de Workspace y después encender la segunda llave.
