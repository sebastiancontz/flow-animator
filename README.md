# Flow Animator

Escenas SVG animadas para explicar flujos de datos. Los archivos JSON guardan el contenido de las clases. El código que convierte esos datos en animación vive en `player/`. La extensión de Quarto vive en `_extensions/flow-animator/` y la clase de ejemplo, en `quarto/`.

## Instalar la extensión

Desde la carpeta de tu proyecto Quarto:

```sh
quarto add sebastiancontz/flow-animator
```

Quarto copia la extensión en `_extensions/sebastiancontz/flow-animator/`. Sube esa carpeta al control de versiones junto con tu proyecto: así el proyecto se renderiza también donde no está instalado Flow Animator, por ejemplo en GitHub Actions.

Para fijar una versión, agrega una etiqueta del repositorio, por ejemplo `quarto add sebastiancontz/flow-animator@v0.2.0`. Para pasar a una versión más nueva:

```sh
quarto update extension sebastiancontz/flow-animator
```

Si antes copiaste la extensión a mano en `_extensions/flow-animator/`, borra esa copia al instalar con `quarto add`; con dos copias, Quarto avisa que el nombre `flow-animator` es ambiguo.

## Usar la extensión en una clase

Guarda el JSON junto al documento y agrega el shortcode donde quieras reproducir la escena:

```markdown
{{< flow-animator escenas.json >}}
```

El archivo se busca desde la carpeta del documento que se está renderizando. Puedes elegir el nivel del título con `heading=2`, por ejemplo `{{< flow-animator escenas.json heading=2 >}}`. Se admite más de un reproductor por página. Quarto incorpora una sola copia del JavaScript y de la hoja de estilos por documento.

Usa `format: html` y, si vas a compartir un solo archivo HTML, agrega `embed-resources: true`. Para renderizar la clase de ejemplo con el paquete ya compilado:

```sh
cd quarto
quarto render clase-flow-animator.qmd --to html
```

El `_quarto.yml` de la raíz existe para que la clase de ejemplo encuentre la extensión en `_extensions/`.

La extensión se entrega con los recursos compilados. El docente que escribe el JSON y renderiza la clase solo necesita Quarto.

## Editar el reproductor React

Dentro de `player/`, ejecuta `npm ci` y `npm run dev`. Para integrar el reproductor en otra aplicación React, usa los módulos `ScenePlayer.jsx`, `icons.js` y `player.css` e instala `lucide-react`.

```jsx
import { ScenePlayer } from './ScenePlayer.jsx';
import clase from './escenas.json';

<ScenePlayer {...clase} headingLevel={2} />
```

Desde `player/`, `npm run export` genera un HTML autónomo y `npm run sync:quarto` compila y actualiza los recursos incluidos en la extensión. Para exportar otro JSON, usa `npm run export -- escenas.json clase.html`.

## Editar una animación en el navegador

### Ejecutar el editor con Docker Compose

Desde la raíz del repositorio, ejecuta `docker compose up -d --build --wait` y abre [el editor local](http://127.0.0.1:8080/). La [demo](http://127.0.0.1:8080/?demo) comparte el mismo servicio. Usa `docker compose down` para detenerlo. Puedes elegir otro puerto con `FLOW_EDITOR_PORT=8081 docker compose up -d --build --wait`.

El contenedor sirve la aplicación compilada. Los borradores se guardan en el navegador por dirección y puerto. Para transferir uno desde Vite, descarga el JSON desde el editor anterior y ábrelo con **Importar JSON** en el nuevo. El servidor MCP sigue ejecutándose por separado mediante stdio.

Si existe `player/public/quarto-preview.html` al construir la imagen, la vista de Quarto incluye el tema de la clase. Puedes generarlo con `npm run preview:quarto` desde `player/` antes de construir. En su ausencia, el editor usa una plantilla de referencia y admite cargar un HTML con recursos incrustados.

### Crear y modificar flujos

**Nuevo flujo** inicia una escena con dos nodos y un envío. Para añadir otro envío, selecciona el origen en el lienzo, pulsa **Conectar desde este nodo** y selecciona el destino. El nuevo paso queda al final de la línea temporal. Puedes cambiar el texto, la duración y el orden en **Pasos**. **Deshacer** y **Rehacer** funcionan durante la sesión de edición.

### Desarrollo local

Inicia `npm run dev` desde `player/` y abre **Abrir editor** en la demo. En **Importar JSON** puedes pegar el resultado de `crear_diagrama` o abrir un archivo JSON. La animación de ejemplo ya está cargada para explorar el editor.

Usa la biblioteca de la izquierda para cambiar de escena o insertar una forma. Puedes arrastrar una forma desde la biblioteca para ubicarla directamente en el lienzo. Selecciona una pieza o un hito en la línea temporal para abrir sus propiedades a la derecha.

- **Escena** cambia el título, el objetivo y las opciones del reproductor. También puedes añadir o quitar escenas.
- **Nodos** cambia los textos, las formas y los iconos. Puedes escribir las coordenadas o arrastrar un nodo en la vista previa.
- **Pasos** edita y reordena los hitos, cambia qué nodos se conectan y ajusta el ritmo del envío.
- **Tabla** inserta una tabla en el lienzo y edita sus filas, columnas y posición. En **Pasos**, asocia una fila a un hito para que aparezca durante la animación.

Abre la pestaña **Quarto** para reproducir el borrador con un ancho normal o móvil. Para ver el tema del ejemplo de este repositorio, ejecuta `npm run preview:quarto` desde `player/`. El comando renderiza la clase y prepara sus estilos para la vista previa. Para revisar el tema de otro documento, renderízalo con `embed-resources: true` y selecciona el HTML con **Cargar HTML de Quarto**. La vista previa usa los estilos y el título del documento con el reproductor del borrador.

Usa **Descargar JSON** para guardar el archivo editado. El editor muestra el shortcode que puedes pegar en el documento `.qmd`. El borrador se guarda en este navegador si hay almacenamiento local disponible.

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

## Usarlo en diapositivas

En una diapositiva RevealJS, el título de la slide ya cumple la función del encabezado del reproductor. Agrega `compact=true` al shortcode para ocultar visualmente el título y el objetivo de la escena (quedan para lectores de pantalla), quitar el botón Presentar y reducir los márgenes, los controles y la leyenda:

```markdown
{{< flow-animator escenas.json compact=true >}}
```

El JSON también admite `"compact": true` en la raíz; el argumento del shortcode tiene prioridad.

Para dejar solo el diagrama en una escena sin tabla, combina `"controls": false` en el JSON con `caption=false` en el shortcode (o `"caption": false` en el JSON). La leyenda de cada paso queda solo para lectores de pantalla, el lienzo pierde su borde y ocupa todo el ancho disponible, y las escenas se reproducen en bucle:

```markdown
{{< flow-animator escenas.json compact=true caption=false >}}
```

## Adaptar los colores a un tema

Todos los colores y tamaños del reproductor son variables CSS `--trazo-*` con los valores actuales como predeterminados. Un proyecto puede redefinirlas en su propia hoja de estilos, por ejemplo:

```css
.reveal .scene-player {
  --trazo-accent: var(--mi-color-primario);
  --trazo-node-default: var(--mi-color-primario);
  --trazo-node-face: #fff;
  --trazo-node-label: #222;
  --trazo-font: "Source Sans 3", sans-serif;
}
```

Variables de la escena: `--trazo-route`, `--trazo-node-default` (color de los nodos sin `color`), `--trazo-node-face`, `--trazo-node-face-active`, `--trazo-node-stroke`, `--trazo-node-shadow`, `--trazo-node-shadow-stroke`, `--trazo-node-label`, `--trazo-node-detail`, `--trazo-packet-ink` y `--trazo-packet-glow`. De los controles: `--trazo-ink`, `--trazo-muted`, `--trazo-line`, `--trazo-control`, `--trazo-hover`, `--trazo-selected`, `--trazo-accent`, `--trazo-focus`, `--trazo-play`, `--trazo-play-hover` y `--trazo-play-ink`. De tipografía y medidas: `--trazo-font`, `--trazo-font-size`, `--trazo-title-size`, `--trazo-caption-size`, `--trazo-caption-min-height` y `--trazo-stage-max-height`.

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

Usa [la clase de ejemplo](quarto/escenas.json) para ver cómo animar una solicitud a un agente y comparar dos consultas a una caché. Cada escena tiene un `id`, un `title`, un `objective`, nodos y pasos ordenados (`cues`). Los nodos tienen coordenadas `x`, `y` en un lienzo de 900 × 360. Con `shape` puedes combinar tarjetas (`card`, predeterminado), símbolos circulares (`icon`) y almacenamientos cilíndricos (`database`). Los dos últimos sitúan el texto debajo del símbolo.

Cada paso dura `duration` segundos. Usa `from` y `to` para conectar dos nodos, o `focus` con el identificador de un nodo para explicar una acción local. Usa `concept` para darle un nombre breve al hito en la línea temporal. Si lo omites, se muestra el `title` del paso. Selecciona un hito en la línea para saltar al paso o arrastra la línea para ajustar la posición.

- `transition` acepta `lead` (anticipación), `hold` (espera al llegar), `crossfade` (desvanecimiento) y `easing` (`linear`, `smooth` u `out`).
- `actions` acepta objetos con `node`, `kind` (`send`, `think`, `receive`, `flash`), `at`, `duration` y `strength`. Los tiempos son relativos al inicio del paso.
- `bend` curva la ruta en vertical para trayectos predominantemente horizontales, y en horizontal para trayectos predominantemente verticales.

### Integrar una tabla en el lienzo

Agrega un objeto `table` a la escena con `title`, `columns` y `rows`. Cada fila tiene un `id` único y tantas `cells` (texto o números) como columnas. Usa `x`, `y`, `width` y `height` para ubicar la tabla dentro del mismo lienzo de 900 × 360. `anchor` une la tabla al nodo indicado con una línea punteada.

```json
{
  "table": {
    "title": "Consultas del producto",
    "x": 267,
    "y": 23,
    "width": 366,
    "height": 142,
    "anchor": "cache",
    "progressive": true,
    "columns": ["Consulta", "Caché", "Fuente"],
    "rows": [
      {"id": "first", "cells": ["Primera", "Vacía", "Base de datos"]},
      {"id": "repeat", "cells": ["Repetida", "Con copia", "Caché"]}
    ]
  }
}
```

En un paso declara, por ejemplo, `"tableRow": "first"` para destacar esa fila al llegar el paquete o al comenzar un paso local. Con `progressive: true`, la tabla aparece en el primer paso que alcanza una fila y agrega las demás cuando les corresponde. Sin esa opción, todas las filas son visibles desde el inicio. Al retroceder se restaura el estado de la tabla para ese momento. La tabla se muestra también con `caption: false`.

## Crear diagramas desde un cliente MCP

El servidor de `mcp/` entrega al modelo la guía y los ejemplos por el propio protocolo. El cliente puede trabajar desde cualquier proyecto.

| Herramienta | Uso |
| --- | --- |
| `obtener_guia` | Consulta el manual de narrativa, composición, iconos y publicación en HTML o RevealJS. |
| `listar_plantillas` | Devuelve tres ejemplos con argumentos listos para adaptar a una solicitud, una comparación con tabla o una diapositiva. |
| `crear_diagrama` | Convierte escenas, nodos y pasos en el JSON del reproductor. Distribuye hasta ocho nodos si omites todas las coordenadas. |
| `validar_diagrama` | Recibe el JSON final en `diagrama`, incluido el formato antiguo con un arreglo raíz. Devuelve `valido`, `errores` y `avisos`. |

Los errores indican problemas de estructura o referencias. Los avisos estiman posibles solapamientos, recortes y dificultades de lectura en el lienzo de 900 × 360. Comprueba el resultado con el tema de destino en la vista de Quarto del editor.

Con [uv](https://docs.astral.sh/uv/) y Python 3.11 o posterior, ejecuta desde la raíz del repositorio:

```sh
uv sync --project mcp --locked
codex mcp add flow-animator -- "$(command -v uv)" run --project "$PWD/mcp" --locked python "$PWD/mcp/server.py"
```

Abre una sesión nueva de Codex. Por ejemplo, pide «Usa Flow Animator para mostrar una solicitud del cliente a la API y su respuesta en bucle. Valida el resultado y guarda el JSON como `quarto/solicitud.json`». El cliente guarda el objeto devuelto por `crear_diagrama`. Puedes incluirlo en un documento Quarto de la misma carpeta con `{{< flow-animator solicitud.json >}}`.

Consulta el [manual para asistentes con MCP](mcp/MANUAL.md) para ver el flujo de trabajo, una llamada completa y cómo guardar el resultado.

## Licencia

Flow Animator se distribuye con [licencia MIT](LICENSE). La extensión de Quarto incluye una copia en `_extensions/flow-animator/LICENSE`, que viaja con cada instalación. React y React DOM (MIT) e iconos Lucide (ISC) mantienen sus propias licencias; sus avisos completos están en `_extensions/flow-animator/THIRD-PARTY.txt`.
