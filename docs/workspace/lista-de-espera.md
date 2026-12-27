# Prepararse para mucha gente (25 de diciembre de 2026; base aplicada el 26 de diciembre, web SIN publicar)

Antes de la publicidad con la consejera. Pedido por Santiago a través del chat de GBA. Tres partes independientes.

## 1. Lista de espera

Quien entra con su GBA ID y no tiene acceso ve «Quiero entrar». Al tocarlo: «Listo, estás en la lista. Cuando te toque, Grana se abre
aquí mismo con tu GBA ID». Si vuelve, la pantalla lo recuerda y puede salirse. No se promete correo, fecha ni lugar, y no se pide ningún dato.
Al volver a la ventana se revisa si ya tiene acceso (como mucho una vez por minuto, en Supabase).

Migración `20261225170000_gba_app_waitlist.sql`, aditiva. Tabla privada `workspace_private.app_waitlist`: persona, app (`grana` | `ultramar`) y fecha.
Se borra cuando la persona recibe acceso, por el camino que sea, y con la cuenta: el borrado de Supabase es suave y no activa el
`on delete cascade`, así que un disparador en `workspace_private.accounts` (`reason = 'deleted'`) borra sus filas, como en Cloft.

| Función | Quién | Qué hace |
|---|---|---|
| `gba_app_waitlist()` | la propia persona | `{grana, ultramar}`: desde cuándo espera, o `null` |
| `gba_app_waitlist_join(p_app)` | la propia persona | `{access, joined_at}`. Repetirlo conserva el lugar. Con `access: true` no se apunta: ya puede entrar |
| `gba_app_waitlist_leave(p_app)` | la propia persona | La saca de la lista |
| `gba_app_waitlist_list(p_app, p_limit)` | dueño de la plataforma | `{total, people: [{user_id, handle, name, joined_at, removed}]}` en orden de llegada, hasta 200 |
| `gba_app_waitlist_grant(p_app, p_users)` | dueño de la plataforma | Da acceso a esas personas (1 a 200) si siguen en la lista. `{granted, skipped}`. Queda en la auditoría |

En Ajustes → «Acceso a la beta»: cuántos esperan en cada app, «Dar acceso a los siguientes 30» (el número se cambia) y confirmación con cuántas personas y cuáles.
A quien ya se le había quitado el acceso (`removed`) no entra en grupo; se decide por separado.
Abrir por rondas es una propuesta: Santiago no lo ha decidido. Para abrir a todos sigue `app_access_policy.open`.

Demo: `?workspace-preview=1&beta-cerrada=1` y, con el papel «Administración técnica de GBA», Ajustes del estudio → «Acceso a la beta».

## 2. Menos consultas de seguridad

`useAccountSecurity` ya no pregunta cada minuto. Ver «Cuándo se consulta» en [seguridad-cuenta.md](seguridad-cuenta.md). Sin migración.

## 3. Avisos más rápidos para equipos

Migración `20261225171000_workspace_notifications_speed.sql`. No toca quién ve cada aviso (`notification_visible`), sólo cuántas veces se pregunta:
una vez por caso distinto en lugar de dos por aviso. La prueba compara la respuesta de antes y la de ahora para todas las cuentas de prueba, y son iguales.

- Producción antes (25 dic): 264 ms en promedio, 38 mil llamadas. La cuenta con más historial tiene 425 avisos sin leer, que son 274 casos distintos.
- Base local con esa misma proporción: de 254 a 145 ms. Falta medirlo en producción.
- `queue_deadline_notices` descarta los avisos ya creados antes de revisar permisos. Hoy no hay entregas en la ventana, así que no es lo que pesa.
- Para volver atrás: las funciones anteriores siguen en `workspace_private` con el sufijo `_before_speed`.

## Para publicar (cada paso con el sí de Santiago)

1. Aplicar las dos migraciones y comprobarlas en sólo lectura. Van antes que `gba_mentis`, que no hace falta para esto.
2. Publicar la web.
3. Escritorio 2.2.0 sigue con la pantalla de antes y la consulta cada minuto hasta su próxima versión.
4. Avisar a Ultramar cuando las funciones existan en producción, y al chat de GBA en cuanto Santiago autorice: el aviso de privacidad con la
   lista de espera se publica junto con esto.

Decisión de Santiago (25 de diciembre, por el chat de GBA): Grana no se limita a mayores de 18. Sin filtro de edad.

Sin verificar: con cuentas reales y en un celular de verdad.
