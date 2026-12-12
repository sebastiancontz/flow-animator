# Flow Animator

Flow Animator reproduce escenas SVG definidas en JSON para explicar flujos de datos. El reproductor usa React y Vite, y se distribuye como aplicación web, HTML autónomo y extensión de Quarto.

## Dónde hacer cambios

- `player/src/ScenePlayer.jsx` contiene el reproductor. Sus estilos e iconos viven en `player/src/player.css` y `player/src/icons.js`.
- `player/src/main.jsx` inicia la demo con `player/src/escenas.json`. `player/src/widget.jsx` inicia los reproductores incrustados. Ambas entradas comparten `player/src/mount.jsx`.
- La extensión vive en `_extensions/flow-animator/`, en la raíz, porque `quarto add sebastiancontz/flow-animator` solo la busca ahí. El `_quarto.yml` de la raíz permite que `quarto/clase-flow-animator.qmd` la use; no la vuelvas a mover dentro de `quarto/`.
- `_extensions/flow-animator/flow-animator.lua` implementa el shortcode `{{< flow-animator escenas.json >}}`. Las rutas relativas se resuelven desde el documento Quarto. `quarto/clase-flow-animator.qmd` usa `quarto/escenas.json` y `quarto/escenas-bucle.json`.
- Si el cambio afecta al widget distribuido con Quarto, actualiza el código fuente y ejecuta `npm run sync:quarto` desde `player/`. El comando regenera `flow-animator.js`, `flow-animator.css` y `THIRD-PARTY.txt` en la extensión.
- `mcp/server.py` expone la herramienta FastMCP que genera el JSON del reproductor. El entorno Python es independiente y se instala con `uv sync --project mcp --locked` desde la raíz.

## Compatibilidad

- Conserva la lectura de archivos JSON con un objeto raíz que contiene `scenes` y de los archivos anteriores con un arreglo de escenas como raíz.
- Con `controls: false`, el reproductor inicia automáticamente y recorre todas las escenas en bucle. Con controles visibles, respeta la configuración habitual de reproducción.
- Cuando cambies el montaje o el shortcode, comprueba que una página pueda tener varios reproductores con una sola copia de los recursos y que se respete el nivel de encabezado de cada instancia.
- Actualiza `README.md` cuando cambien las opciones públicas del JSON o el uso de la extensión.

## Desarrollo y verificación

Desde `player/`, usa una versión de Node compatible con Vite (`^20.19.0 || >=22.12.0`) y ejecuta `npm ci`.

- `npm run dev` abre la demo local.
- `npm run build` comprueba la compilación de la aplicación.
- `npm run export -- src/escenas.json /tmp/flow-animator.html` genera un HTML autónomo para probar el widget fuera de Quarto.

Desde `quarto/`, ejecuta `quarto render clase-flow-animator.qmd --to html` para generar la clase de ejemplo. Si cambias la reproducción o la integración, abre el HTML y revisa las dos instancias, una con controles y otra en bucle automático.
