# Flow Animator

Escenas SVG animadas para explicar flujos de datos. Los archivos JSON guardan el contenido de las clases. El código que convierte esos datos en animación vive en `player/`. La integración con Quarto vive en `quarto/`.

## Usar la extensión en una clase

Copia `quarto/_extensions/flow-animator` a `_extensions/` de tu proyecto Quarto. Guarda el JSON junto al documento y agrega el shortcode donde quieras reproducir la escena:

```markdown
{{< flow-animator escenas.json >}}
```

El archivo se busca desde la carpeta del documento que se está renderizando. Puedes elegir el nivel del título con `heading=2`, por ejemplo `{{< flow-animator escenas.json heading=2 >}}`. Se admite más de un reproductor por página. Quarto incorpora una sola copia del JavaScript y de la hoja de estilos por documento.

Usa `format: html` y, si vas a compartir un solo archivo HTML, agrega `embed-resources: true`. Para renderizar la clase de ejemplo con el paquete ya compilado:

```sh
cd quarto
quarto render clase-flow-animator.qmd --to html
```

La extensión se entrega con los recursos compilados. El docente que escribe el JSON y renderiza la clase solo necesita Quarto.

## Editar el reproductor React

Dentro de `player/`, ejecuta `npm ci` y `npm run dev`. Para integrar el reproductor en otra aplicación React, usa los módulos `ScenePlayer.jsx`, `icons.js` y `player.css` e instala `lucide-react`.

```jsx
import { ScenePlayer } from './ScenePlayer.jsx';
import clase from './escenas.json';

<ScenePlayer {...clase} headingLevel={2} />
```

Desde `player/`, `npm run export` genera un HTML autónomo y `npm run sync:quarto` compila y actualiza los recursos incluidos en la extensión. Para exportar otro JSON, usa `npm run export -- escenas.json clase.html`.

## Mostrar u ocultar los controles

Define `"controls": false` en la raíz del JSON, junto a `scenes`. El reproductor empieza solo, reproduce todas las escenas en orden y repite desde la primera. En este modo, `autoPlay` y `seamless` no afectan la reproducción. Con `"controls": true` (el valor predeterminado), se muestran los controles y se respeta la configuración de reproducción habitual. La clase de ejemplo incluye ambos modos.

## Configurar el fondo

El aspecto se define una vez por reproductor:

```json
{
  "appearance": {
    "background": "transparent",
    "stageBackground": "transparent",
    "grid": false,
    "theme": "light"
  },
  "scenes": []
}
```

Rellena `scenes` con una o más escenas. `background` controla el fondo del reproductor y `stageBackground` solo el lienzo. Ambos aceptan valores CSS de fondo, incluidos colores y gradientes. Por defecto son transparentes y la cuadrícula está desactivada. Usa `theme: "dark"` sobre una página oscura para mantener legibles los controles. El modo Presentar usa un fondo propio para cubrir la página detrás de la proyección. Los JSON de versiones anteriores que eran solo un arreglo de escenas también funcionan.

## Biblioteca de iconos

Pon el identificador en `nodes[].icon`, por ejemplo `"icon": "database"`.

| Tema | Identificadores |
| --- | --- |
| Personas y agentes | `user`, `bot`, `brain` |
| Infraestructura | `cloud`, `server`, `database`, `storage`, `cpu`, `circuit`, `network`, `cable`, `globe` |
| Lógica y aplicaciones | `workflow`, `layers`, `code`, `terminal`, `search`, `activity`, `bolt` |
| Comunicación y seguridad | `message`, `mail`, `document`, `shield`, `lock` |

También se aceptan `agent`, `data` y `cache`, los alias de los primeros ejemplos. Los avisos de licencia de Lucide y React se incluyen en la distribución.

## Animar una escena

Usa `quarto/escenas.json` como ejemplo. Cada escena tiene un `id`, un `title`, un `objective`, nodos y pasos ordenados (`cues`). Los nodos tienen coordenadas `x`, `y` en un lienzo de 900 × 360. Cada paso usa los identificadores `from` y `to` para conectar nodos, y `duration` en segundos.

- `transition` acepta `lead` (anticipación), `hold` (espera al llegar), `crossfade` (desvanecimiento) y `easing` (`linear`, `smooth` u `out`).
- `actions` acepta objetos con `node`, `kind` (`send`, `think`, `receive`, `flash`), `at`, `duration` y `strength`. Los tiempos son relativos al inicio del paso.
