import json
from pathlib import Path
from typing import Annotated, Literal

from fastmcp import FastMCP
from fastmcp.exceptions import ToolError
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, StringConstraints, ValidationError

from composition import inspect_scene

BASE = Path(__file__).resolve().parent

INSTRUCCIONES = """\
Flow Animator convierte una descripción en un diagrama animado de flujos de datos.

Consulta obtener_guia y decide dónde se mostrará el flujo. Elige un ejemplo con listar_plantillas,
adapta su campo argumentos y pásalo a crear_diagrama. Envía su structuredContent sin cambios
como diagrama a validar_diagrama. Corrige los errores y revisa los avisos antes de entregar
el JSON de crear_diagrama. Guárdalo junto al documento.

Diapositivas (RevealJS, Quarto con format revealjs):
- Una animación por diapositiva: una sola escena por llamada y un archivo JSON por diapositiva. Si el
  flujo tiene varias etapas, haz una llamada por etapa y pon cada una en su propia diapositiva.
- Elige un modo por presentación y mantenlo en todas sus diapositivas, salvo que el usuario pida otro.
- Pasa compact=true a crear_diagrama. Por defecto, muestra solo el diagrama en bucle con
  controls=false y caption=false. Usa controls=true solo si el usuario pide controles
  para pausar o avanzar paso a paso.
- Configura compact y caption solo en el JSON. Usa {{< flow-animator archivo.json >}}.
- Sin leyenda visible, el título de la diapositiva lleva la conclusión y cada packet, breve, el mensaje.
  Omite table para mostrar únicamente el diagrama.
- Cada tarjeta mide 166 × 105 en un lienzo de 900 × 360: caben unas cuatro columnas y hasta tres filas.
  No pongas una tarjeta en medio de la ruta entre otras dos. Si no cabe, parte el flujo en más diapositivas.
- No indiques color en los nodos salvo que signifique algo: el tema del proyecto define los colores.

Páginas HTML
Puedes juntar varias escenas en un reproductor con controls=true y caption=true.
Usa {{< flow-animator archivo.json >}}.
"""

mcp = FastMCP("Flow Animator", instructions=INSTRUCCIONES)

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Node(InputModel):
    id: Text
    label: Text
    detail: str | None = None
    icon: str | None = Field(None, description="Icono de Flow Animator, como user, bot o database.")
    color: str | None = None
    shape: Literal["card", "icon", "database"] | None = Field(
        None, description="Tarjeta (predeterminada), símbolo circular o cilindro de almacenamiento."
    )
    x: FiniteFloat | None = Field(None, ge=0, le=900)
    y: FiniteFloat | None = Field(None, ge=0, le=360)


class Transition(InputModel):
    lead: FiniteFloat | None = Field(None, ge=0)
    hold: FiniteFloat | None = Field(None, ge=0)
    crossfade: FiniteFloat | None = Field(None, ge=0)
    easing: Literal["linear", "smooth", "out"] | None = None


class Action(InputModel):
    node: Text
    kind: Literal["send", "think", "receive", "flash"]
    at: FiniteFloat | None = None
    duration: FiniteFloat | None = Field(None, gt=0)
    strength: FiniteFloat | None = Field(None, ge=0, le=2)


class Cue(InputModel):
    origin: Text | None = Field(None, alias="from", description="ID de origen. Úsalo con to al enviar un paquete.")
    to: Text | None = None
    focus: Text | None = Field(None, description="ID del nodo para un paso local. Sustituye from y to.")
    duration: FiniteFloat = Field(2.5, gt=0, description="Duración en segundos.")
    title: Text
    concept: Text | None = Field(None, description="Etiqueta breve del hito en la línea temporal.")
    caption: str | None = None
    packet: str | None = None
    bend: FiniteFloat | None = None
    transition: Transition | None = None
    actions: list[Action] | None = None
    tableRow: Text | None = Field(None, description="ID de la fila que se destaca al llegar el paquete o al iniciar un paso local.")


class TableRow(InputModel):
    id: Text
    cells: list[str | int | FiniteFloat] = Field(min_length=1)


class SceneTable(InputModel):
    title: Text
    columns: list[Text] = Field(min_length=1)
    rows: list[TableRow] = Field(min_length=1)
    x: FiniteFloat = Field(275, ge=0, lt=900, description="Borde izquierdo de la tabla en el lienzo.")
    y: FiniteFloat = Field(190, ge=0, lt=360, description="Borde superior de la tabla en el lienzo.")
    width: FiniteFloat = Field(350, gt=0, le=900)
    height: FiniteFloat = Field(150, gt=0, le=360)
    anchor: Text | None = Field(None, description="Nodo unido a la tabla por una línea punteada.")
    progressive: bool | None = Field(None, description="Muestra cada fila cuando la alcanza un paso con tableRow.")


class Scene(InputModel):
    id: Text
    title: Text
    objective: str | None = None
    nodes: list[Node] = Field(min_length=1)
    cues: list[Cue] = Field(min_length=1, description="Envíos y pasos locales en orden de reproducción.")
    table: SceneTable | None = None


class Appearance(InputModel):
    background: str | None = None
    stageBackground: str | None = None
    grid: bool | None = None
    theme: Literal["light", "dark"] | None = None


def automatic_positions(scene: Scene) -> list[tuple[float, float]]:
    count = len(scene.nodes)
    if count > 8:
        raise ToolError(f"«{scene.id}» admite hasta ocho nodos automáticos. Indica x e y para más nodos.")

    table = scene.table
    if table:
        # Reserve room for the label below icons, plus a gap around the table.
        bands = [(65, table.y - 90), (table.y + table.height + 65, 270)]
        for low, high in bands:
            if low <= high and count <= 4:
                return [(450 + (i - (count - 1) / 2) * 210, (low + high) / 2) for i in range(count)]

        slots = []
        for y in (80, 260):
            for x in (120, 340, 560, 780):
                if (x + 95 <= table.x or x - 95 >= table.x + table.width
                        or y + 90 <= table.y or y - 65 >= table.y + table.height):
                    slots.append((x, y))
        if len(slots) < count:
            raise ToolError(f"«{scene.id}» tiene espacio automático para {len(slots)} nodos con esa tabla. "
                            "Mueve la tabla o indica x e y para cada nodo.")
        return slots[:count]

    positions = []
    for index in range(count):
        row, column = divmod(index, 4)
        row_size = min(4, count - row * 4)
        positions.append((450 + (column - (row_size - 1) / 2) * 210, 180 if count <= 4 else 105 + row * 150))
    return positions


def compile_scene(scene: Scene) -> dict:
    nodes = {node.id: node for node in scene.nodes}
    if len(nodes) != len(scene.nodes):
        raise ToolError(f"«{scene.id}» contiene identificadores de nodo repetidos.")

    row_ids = set()
    if scene.table:
        if scene.table.x + scene.table.width > 900 or scene.table.y + scene.table.height > 360:
            raise ToolError(f"La tabla de «{scene.id}» debe quedar dentro del lienzo de 900 × 360.")
        if scene.table.anchor is not None and scene.table.anchor not in nodes:
            raise ToolError(f"La tabla de «{scene.id}» debe señalar un nodo existente.")
        for row in scene.table.rows:
            if row.id in row_ids or len(row.cells) != len(scene.table.columns):
                raise ToolError(f"«{scene.id}» requiere filas con identificadores únicos y una celda por columna.")
            row_ids.add(row.id)

    for cue in scene.cues:
        if cue.focus is not None:
            if cue.focus not in nodes or cue.origin is not None or cue.to is not None:
                raise ToolError(f"«{cue.title}» requiere un nodo existente en focus y omitir from y to.")
        elif cue.origin == cue.to or cue.origin not in nodes or cue.to not in nodes:
            raise ToolError(f"«{scene.id}» requiere dos nodos distintos y existentes en «{cue.title}».")
        if cue.tableRow is not None and cue.tableRow not in row_ids:
            raise ToolError(f"«{cue.title}» hace referencia a una fila de tabla desconocida.")
        for action in cue.actions or []:
            if action.node not in nodes:
                raise ToolError(f"«{scene.id}» contiene una acción para el nodo desconocido «{action.node}».")

    if scene.table and scene.table.progressive:
        missing = row_ids.difference(cue.tableRow for cue in scene.cues)
        if missing:
            raise ToolError(f"«{scene.id}» tiene filas progresivas sin tableRow en los pasos: {', '.join(sorted(missing))}.")

    data = scene.model_dump(by_alias=True, exclude_none=True)
    if all(node.x is not None and node.y is not None for node in scene.nodes):
        return data
    if any(node.x is not None or node.y is not None for node in scene.nodes):
        raise ToolError(f"«{scene.id}» requiere x e y para todos los nodos o para ninguno.")
    for node, (x, y) in zip(data["nodes"], automatic_positions(scene), strict=True):
        node.update(x=x, y=y)
    return data


@mcp.tool(annotations={"readOnlyHint": True, "openWorldHint": False})
def obtener_guia() -> str:
    """Consulta el manual completo de narrativa, composición, iconos, JSON, HTML y RevealJS."""
    return (BASE / "MANUAL.md").read_text(encoding="utf-8")


@mcp.tool(annotations={"readOnlyHint": True, "openWorldHint": False})
def listar_plantillas() -> dict:
    """Devuelve plantillas de ejemplo. Adapta el campo argumentos de una de ellas y pásalo a crear_diagrama."""
    return json.loads((BASE / "plantillas.json").read_text(encoding="utf-8"))


class Diagram(InputModel):
    scenes: list[Scene] = Field(min_length=1)
    controls: bool = True
    autoPlay: bool = False
    caption: bool = True
    seamless: bool = True
    compact: bool = False
    appearance: Appearance | None = None


@mcp.tool(annotations={"readOnlyHint": True, "openWorldHint": False})
def validar_diagrama(
    diagrama: Annotated[dict | list, Field(description="Objeto devuelto por crear_diagrama, sin cambios.")],
) -> dict:
    """Revisa el JSON generado o un arreglo antiguo de escenas. Devuelve errores y avisos visuales estimados.

    Pasa directamente el objeto de crear_diagrama. Revisa avisos incluso cuando valido sea true.
    """
    errors = []
    warnings = []
    try:
        document = Diagram.model_validate({"scenes": diagrama} if isinstance(diagrama, list) else diagrama, strict=True)
    except ValidationError as exc:
        for issue in exc.errors():
            path = ".".join(map(str, issue["loc"]))
            errors.append(f"{path}: {issue['msg']}")
        return {"valido": False, "errores": errors, "avisos": warnings}

    if document.compact:
        if len(document.scenes) > 1:
            warnings.append(dict(
                escena=None, codigo="varias_escenas_diapositiva", elemento="scenes",
                mensaje="En una diapositiva va una escena por JSON. Reparte las demás en otras diapositivas.",
            ))
        if document.controls:
            warnings.append(dict(
                escena=None, codigo="controles_diapositiva", elemento="controls",
                mensaje="En diapositivas, usa controls=false salvo que el usuario haya pedido controles.",
            ))

    seen = set()
    for index, scene in enumerate(document.scenes):
        if scene.id in seen:
            errors.append(f"Escena repetida «{scene.id}». Usa identificadores únicos.")
        seen.add(scene.id)
        try:
            compiled = compile_scene(scene)
        except ToolError as exc:
            errors.append(str(exc))
            continue
        if scene.nodes[0].x is None:
            errors.append(f"«{scene.id}» necesita coordenadas en el JSON final. Genera el flujo con crear_diagrama.")
        raw = diagrama[index] if isinstance(diagrama, list) else diagrama["scenes"][index]
        for step, cue in enumerate(raw["cues"]):
            if "duration" not in cue:
                errors.append(f"«{scene.id}» requiere duration en cues[{step}] para reproducirse.")
        warnings.extend(inspect_scene(compiled))
    return {"valido": not errors, "errores": errors, "avisos": warnings}


@mcp.tool(annotations={"readOnlyHint": True, "openWorldHint": False})
def crear_diagrama(
    scenes: Annotated[list[Scene], Field(min_length=1, description=(
        "Escenas del reproductor. En una diapositiva, exactamente una: una animación por diapositiva."))],
    controls: Annotated[bool, Field(description=(
        "Muestra pestañas, botones y línea de tiempo. En diapositivas, false salvo que el usuario quiera "
        "pausar o avanzar paso a paso; con false la escena se repite en bucle."))] = True,
    auto_play: Annotated[bool, Field(description=(
        "Inicia la reproducción al cargar el diagrama. Con controls=false siempre se inicia automáticamente."))] = False,
    seamless: Annotated[bool, Field(description=(
        "Con controles visibles, pasa a la siguiente escena al terminar la actual. Con controls=false siempre avanza en bucle."))] = False,
    caption: Annotated[bool, Field(description=(
        "Muestra la leyenda de cada paso. En diapositivas sin controles, false: queda solo el diagrama."))] = True,
    appearance: Annotated[Appearance | None, Field(description=(
        "Configura el tema, la cuadrícula y los fondos del reproductor y del lienzo."))] = None,
    compact: Annotated[bool | None, Field(description="Activa el modo compacto de Quarto en el JSON.")] = None,
) -> dict:
    """Genera el JSON animado de Flow Animator a partir de escenas, nodos y pasos.

    Consulta obtener_guia y listar_plantillas antes de crear. Revisa el resultado con validar_diagrama.
    Para una diapositiva, usa una escena y compact=true. Por defecto, usa controls=false y caption=false.

    Omite x e y en todos los nodos de una escena para distribuirlos automáticamente.
    Con controls=false, todas las escenas se reproducen en bucle.
    Con caption=false se oculta la leyenda de cada paso; junto con controls=false queda solo el diagrama.
    Guarda el objeto devuelto como archivo JSON para usarlo en el reproductor o en Quarto.
    """
    if len({scene.id for scene in scenes}) != len(scenes):
        raise ToolError("Los identificadores de escena deben ser únicos.")

    diagram = {
        "controls": controls,
        "autoPlay": auto_play,
        "seamless": seamless,
        "caption": caption,
        "scenes": [compile_scene(scene) for scene in scenes],
    }
    if appearance is not None:
        diagram["appearance"] = appearance.model_dump(exclude_none=True)
    if compact is not None:
        diagram["compact"] = compact
    return diagram


if __name__ == "__main__":
    mcp.run(transport="stdio")
