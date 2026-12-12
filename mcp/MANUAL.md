# Manual de Flow Animator para un asistente con MCP

Antes de diseñar, identifica la pregunta del alumno y el formato de destino. Consulta `listar_plantillas` y adapta los `argumentos` de un ejemplo a la petición. Pásalos a `crear_diagrama`. Envía el resultado a `validar_diagrama` en el argumento `diagrama`. Corrige los errores, revisa los avisos y vuelve a crear y validar el flujo antes de entregarlo.

## Narrativa y composición

- Explica una idea por escena. Empieza con una pregunta concreta, muestra la acción que cambia el estado y termina con el resultado observable. Por ejemplo, sigue la primera búsqueda de un producto y repítela para mostrar cómo cambia el recorrido al existir una copia.
- Usa `icon` para participantes, `card` para componentes con detalle y `database` para almacenamiento. Reserva el color para diferencias que ayuden a interpretar el flujo. Las etiquetas deben distinguir los actores incluso sin color.
- En la línea temporal, escribe un sustantivo breve en `concept` y describe la acción con un verbo en `title`. Usa `caption` para explicar por qué ocurre. En `packet` indica qué viaja, por ejemplo «ID 42». Los nodos son visibles desde el inicio. Divide en escenas los grupos que deban introducirse por separado.
- Para una operación interna usa `focus`. En un envío, `transition.lead` da tiempo para identificar el origen y `transition.hold` para leer el resultado. Ambos se expresan en segundos y el reproductor limita cada uno al 40 % de la duración. Con `bend` puedes separar trayectos de ida y vuelta. Prueba valores de signos opuestos.
- Añade una tabla cuando comparar resultados ayude a responder la pregunta. Con `progressive: true`, la fila vinculada aparece al llegar el paquete o al comenzar un paso local. Deja tiempo para leerla antes de avanzar.
- En HTML usa controles y leyendas salvo que se pida un bucle. Para RevealJS sigue la sección de diapositivas. Revisa la composición al tamaño de publicación. El validador estima las dimensiones del texto y las rutas, y la tipografía final depende del tema.

## De la descripción al diagrama

1. Identifica los componentes y el orden de los mensajes. Usa una escena para cada flujo que el usuario deba seguir por separado.
2. Crea un nodo para una operación local con `focus` o al menos dos para un envío. Cada nodo necesita un `id` único y `label`. Puedes añadir `detail`, `color` e `icon`. Con `shape` puedes elegir entre `card` (predeterminado), `icon` o `database`. Iconos disponibles: user, bot, brain, cloud, server, database, storage, cpu, circuit, network, cable, globe, workflow, layers, code, terminal, search, activity, bolt, message, mail, document, shield, lock. También se admiten agent, data y cache.
3. Ordena los pasos en `cues`. Cada paso tiene un `title` y puede llevar una etiqueta breve en `concept` para la línea temporal. Usa `from` y `to` con dos nodos distintos de la misma escena para enviar un paquete, o indica el nodo en `focus` para explicar una operación local. `packet` etiqueta el mensaje animado y `caption` explica lo que ocurre. Si indicas `duration`, usa un número positivo en segundos. El valor predeterminado es 2,5.
4. Omite las coordenadas de todos los nodos para distribuir hasta ocho automáticamente. Para controlar la composición, indica `x` e `y` en todos los nodos de la escena. El lienzo mide 900 × 360. Deja margen para las tarjetas y espacio para que las rutas puedan verse.
5. Si una comparación o un resultado requiere una tabla, agrega `table` a la escena. Define su rectángulo dentro del lienzo con `x`, `y`, `width` y `height`. Usa `anchor` si debe apuntar a un nodo y `tableRow` en los pasos que deban destacar una fila. Con `progressive: true`, cada fila aparece cuando se alcanza. Consulta el ejemplo `comparacion` de `listar_plantillas`.
6. Llama a `crear_diagrama`. Puedes incluir `compact: true` para guardar el modo compacto en el JSON. La distribución automática reserva la zona de la tabla y avisa cuando faltan posiciones. Cada fila progresiva necesita al menos un paso con su `tableRow`. Si la herramienta rechaza los argumentos, corrige el campo que indica el error y vuelve a llamar.

## Ejemplo de argumentos

Esta llamada muestra un cliente MCP que invoca una herramienta y recibe su resultado. Los pasos se reproducen en el orden de `cues`.

```json
{
  "controls": true,
  "auto_play": false,
  "scenes": [
    {
      "id": "llamada-mcp",
      "title": "De la llamada al resultado",
      "objective": "Seguir el recorrido de una llamada a una herramienta.",
      "nodes": [
        {"id": "cliente", "label": "Cliente MCP", "icon": "terminal"},
        {"id": "servidor", "label": "Servidor MCP", "icon": "server"},
        {"id": "herramienta", "label": "Herramienta", "icon": "workflow"}
      ],
      "cues": [
        {"from": "cliente", "to": "servidor", "title": "Invocar", "packet": "tools/call", "caption": "El cliente envía el nombre de la herramienta y sus argumentos."},
        {"from": "servidor", "to": "herramienta", "title": "Ejecutar", "packet": "Argumentos", "caption": "El servidor ejecuta la herramienta con los datos recibidos."},
        {"from": "herramienta", "to": "servidor", "title": "Recoger el resultado", "packet": "Resultado", "caption": "La herramienta devuelve su salida al servidor."},
        {"from": "servidor", "to": "cliente", "title": "Responder", "packet": "Respuesta", "caption": "El servidor entrega el resultado al cliente."}
      ]
    }
  ]
}
```

Usa `controls: false` para reproducir todas las escenas en bucle. Con `caption: false` se oculta la leyenda de cada paso; con ambos queda solo el diagrama. Con controles visibles, `auto_play: true` inicia la reproducción al abrir el diagrama. El argumento `auto_play` aparece como `autoPlay` en el JSON devuelto.

## Validar antes de entregar

Llama a `validar_diagrama` con el objeto de `structuredContent` de `crear_diagrama`. También admite JSON del editor y arreglos antiguos. `valido` indica si la estructura pasó la validación. Revisa además `avisos` para detectar problemas visuales. Si una ruta cruza otro nodo, mueve el nodo o ajusta `bend`. Si falta espacio, divide la escena. Conserva el JSON del diagrama para la entrega.

## Entregar el resultado

La herramienta devuelve un objeto JSON y tu cliente se encarga de guardarlo si el usuario pide un archivo. Guarda el objeto de `structuredContent` directamente, sin el envoltorio MCP ni las comillas de un bloque Markdown. Si el cliente muestra la salida como texto, toma el objeto JSON de esa salida. Si careces de acceso al sistema de archivos, entrega el JSON al usuario.

Para usarlo en Quarto, guarda el archivo junto al documento, por ejemplo con el nombre `llamada-mcp.json`, y añade este shortcode al documento con formato HTML:

```markdown
{{< flow-animator llamada-mcp.json >}}
```

Si puedes renderizar el documento, verifica que aparece el reproductor y que los pasos siguen el orden pedido.

## Diagramas para diapositivas

Para una presentación RevealJS, pasa `compact: true` a `crear_diagrama`. Configura `compact` y `caption` solo en el JSON.

1. Usa **una animación por diapositiva**: llama a `crear_diagrama` con una sola escena y guarda un JSON por diapositiva. Si el flujo tiene varias etapas, reparte cada etapa en su propia diapositiva en lugar de juntarlas como escenas de un mismo reproductor.
2. Elige un modo por presentación y mantenlo en todas sus diapositivas, salvo que el usuario pida otro. Por defecto, pasa `controls: false` y `caption: false` a `crear_diagrama` y omite la tabla para mostrar solo el diagrama. La escena se reproduce en bucle y las leyendas quedan disponibles para lectores de pantalla. Usa `controls: true` si el usuario pide controles para pausar o avanzar paso a paso.
3. Inserta el JSON con el mismo shortcode en ambos modos.

   ```markdown
   ## Los modelos envían una receta, no datos

   {{< flow-animator modelos.json >}}
   ```

4. Como no hay leyenda visible, el título de la diapositiva lleva la conclusión y los `packet` llevan el mensaje de cada paso (por ejemplo, «2.158 casas» o «Learner»). Escribe paquetes breves.
5. Cuida la composición del lienzo de 900 × 360. Cada tarjeta mide 166 × 105, así que caben unas cuatro columnas por fila con espacio para ver el paquete, y hasta tres filas. Las rutas salen por los costados de las tarjetas: no pongas una tarjeta en medio de la ruta entre otras dos. Si el flujo no cabe, pártelo en más diapositivas antes que apretar las tarjetas.
6. No indiques `color` en los nodos salvo que el color signifique algo: los colores, la tipografía y el acento los pone el tema del proyecto mediante las variables `--trazo-*`.
7. Si el proyecto tiene una forma de medir si el contenido se sale de la diapositiva, úsala después de renderizar.
