# Cómo se mueve Grana (26 de diciembre de 2026, publicado en web, `b6f2260`)

Pedido de Santiago: revisar animaciones y transiciones de toda la app. Antes había 15 tiempos distintos y lo que más se usa
(abrir «Anotar», cambiar de sección, palomear una tarea) cambiaba de golpe. Ahora hay un solo estilo para los tres espacios.
Sin migración: no se guarda nada nuevo.

- **Tiempos** en `motion.css` (`--mo-quick` 140 ms, `--mo-soft` 240 ms, `--mo-move` 300 ms, `--mo-ease`). Úsalos; no escribas otros.
- **Código** en `motion.mjs`: `useArrival` (sección o frase que cambia), `useFlow` + `data-flow` (listas), `usePanel` (paneles y
  ventanas que entran y se despiden), `pop` (palomitas). Las ventanas crecen desde el botón con `modalMotion.mjs`, que ya existía.
- **Hojas del teléfono:** suben y bajan enteras, sin transparentarse. En computadora, «Anotar» crece desde su botón y regresa a él.
- **Tareas:** se palomea al tocarla, se manda a guardar en ese momento y 320 ms después se va; las demás cierran el hueco.
- **Botones:** todos se hunden un poco al tocarlos. Las barras de arriba, el escritorio al personalizar y el editor, no.
- **La despedida es una copia** (`data-ghost`) que no se puede tocar ni la lee un lector de pantalla: cerrar no espera a nada.
- **«Reducir movimiento»** del aparato deja todo al momento, en css y en código.
- Se quedan como estaban: la bienvenida, el nopal y la orilla de Ultramar.
- De paso: en el celular el aviso ya no tapa «Anotar» en ninguna sección, y Tareas ya no se mueve 4 px de lado.
- Pruebas: `tests/motion.test.mjs`. Revisado cuadro por cuadro en 1280 y 390, en Chrome. Sin verificar: Safari y un teléfono real
  (sobre todo la hoja de «Anotar» con el teclado del iPhone).
