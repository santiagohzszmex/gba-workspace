# Seguridad y cuenta del GBA ID dentro de la app

14 de diciembre de 2026. Sin commit y sin publicar, en la rama `claude/espacio-personal`. Por ahora sólo se ve en la demo del espacio de artista (`?workspace-preview=1&independiente=1`).

## Qué pidió Santiago

- Los avisos son de todo GBA, no sólo de un espacio o de una app.
- Avisar si alguien entró a la cuenta desde otro aparato.
- Administrar la cuenta desde la app, para tener todo unificado.

## Qué hay

**Campana («Avisos de GBA»).** Los avisos de seguridad del GBA ID van primero; después vienen los de cada espacio (GIMG, más adelante Ultramar).
- **Un aparato nuevo pide entrar.** El punto de la campana se pone naranja. El botón «Revisar» abre «Tu cuenta» con el cursor en el código. «No fui yo» rechaza la solicitud.
- **Un aparato entró en los últimos 7 días.** El aviso dice «Se abrió tu cuenta en iPhone · Safari. ¿Fuiste tú?».
  - «Fui yo» lo guarda en este aparato y el aviso no vuelve a salir.
  - «No fui yo» cierra la sesión de ese aparato y lleva a hacer una tarjeta nueva, por si alguien conoce el PIN.
- Los tiempos van en minutos y horas («hace 3 minutos»).

**Tu cuenta → Seguridad.**
- **Solicitudes pendientes:** se escribe el código que muestra el otro aparato, y luego «Aprobar» o «No fui yo».
- **Aparatos con tu sesión:**
  - este aparato va primero;
  - de cada uno se ve cuándo entró y su último uso, con un ícono de teléfono, tableta o computadora;
  - los que entraron hace poco llevan «Nuevo»;
  - «Cerrar sesión» se confirma en la misma línea.
- **Tarjeta de recuperación:** el servidor genera 5 palabras nuevas. Para usarlas hay que marcar «Ya la guardé» y escribir el PIN; la tarjeta anterior deja de servir.
- Si el aparato todavía no es de confianza, la app lo dice y desactiva las acciones (el servidor también las rechaza).
- Si el servidor no tiene estas acciones o no responde, queda el enlace a gba.software/id como antes.

Está traducido a inglés y portugués y se probó a 375 px.

## Cómo funciona

El servidor ya existe: `gba_id_account` en VISTA, migración `20261212150841_gba_id_trusted_devices`, en producción desde el 12 de diciembre. No hace falta ninguna migración nueva.

| Archivo | Qué hace |
|---|---|
| `src/auth/identityRequest.mjs` | `requestAccount` manda `account_overview`, `approve`, `deny`, `revoke_device` o `new_card`. La sesión va en el encabezado `Authorization`, nunca en el cuerpo. Una acción desconocida o la falta de sesión no se mandan. |
| `src/auth/identityGateway.js` | `gbaIdAccount` toma la sesión abierta de este aparato. |
| `src/workspace/accountSecurity.mjs` | Arma los avisos y la lista de aparatos a partir del resumen del servidor. Guarda los «Fui yo» en este aparato. Tiene la cuenta de ejemplo de la demo. |
| `src/workspace/AccountSecurity.jsx` | `useAccountSecurity` consulta la cuenta sólo cuando hace falta (ver «Cuándo se consulta»). Contiene el aviso de la campana y el panel de la cuenta. Con `preview`, todo pasa en la memoria de la demo (código `KTR 4QM`). |

**Cuándo se consulta** (`src/workspace/accountRefresh.mjs`, 25 de diciembre de 2026, sin publicar). Cada consulta gasta una función de Vercel,
así que ya no hay un reloj permanente: al entrar; al volver a la ventana, como mucho cada 5 minutos; al abrir la campana o el menú de la
cuenta; y cada 15 segundos con «Tu cuenta» abierta (máximo 10 minutos), que es donde se aprueba un aparato nuevo. Con la pestaña oculta, nada.
El aparato nuevo que espera aprobación (`WorkspaceAuth.jsx`) pregunta cada 3 segundos el primer minuto y luego cada 10; oculto, nada.

Pruebas: `tests/account-security.test.mjs` tiene 15 comprobaciones y está encadenada en `test:workspace`. `test:workspace`, `test:desktop`, `web:build` y `workspace:build` pasan.

`src/context/AuthContext.jsx` no se tocó.

## Pendiente

- **Probar con la cuenta real.** Hay que ver qué responde `account_overview` con la segunda llave apagada, en particular si `this_device_trusted` es verdadero para los aparatos que ya entraban. Sin verificar.
- **Conectarlo a la app real.** Hoy sólo lo usa la demo del espacio de artista, porque la barra común (`SpacesBar`) todavía no está en la app publicada. El hook ya habla con el servidor cuando no es demo.
- **Faltan cosas en el servidor (VISTA), que no se tocó:**
  - cambiar el PIN con la sesión abierta (hoy sólo se puede con la tarjeta, al recuperar la cuenta);
  - un historial de entradas, incluidos los intentos fallidos.

  Con la segunda llave apagada, alguien que conozca el PIN puede entrar sin tarjeta. Por eso cambiar el PIN es lo que más falta.
- **Avisos de todo GBA desde un solo lugar.** Hoy la campana junta los avisos de seguridad con los de cada espacio dentro de la app. Para que lleguen avisos de otras apps de GBA (Ultramar, gba.software) hace falta una fuente común en el servidor.
