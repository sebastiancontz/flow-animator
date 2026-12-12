"""Estimaciones del lienzo de 900 × 360 a partir de escenas ya compiladas."""

from itertools import combinations
from typing import NamedTuple


class Box(NamedTuple):
    left: float
    top: float
    right: float
    bottom: float

    def overlaps(self, other):
        return (self.left < other.right and other.left < self.right
                and self.top < other.bottom and other.top < self.bottom)

    def clipped(self):
        return self.left < 0 or self.top < 0 or self.right > 900 or self.bottom > 360


def node_box(node):
    x, y = node["x"], node["y"]
    if node.get("shape", "card") == "card":
        return Box(x - 83, y - 53, x + 83, y + 60)
    width = max(36, len(node["label"]) * 6.5, len(node.get("detail", "")) * 4.5)
    return Box(x - width, y - 34, x + width, y + (80 if node.get("detail") else 62))


def anchor(node, dx, dy):
    # Mismos límites de conexión que anchor() en ScenePlayer.jsx.
    shape = node.get("shape", "card")
    width, top, bottom = {"card": (83, 53, 52), "icon": (34, 34, 79), "database": (36, 34, 79)}[shape]
    scale = .45
    if dx:
        scale = min(scale, width / abs(dx))
    if dy:
        scale = min(scale, (top if dy < 0 else bottom) / abs(dy))
    return node["x"] + dx * scale, node["y"] + dy * scale


def packet_path(source, target, cue):
    dx, dy = target["x"] - source["x"], target["y"] - source["y"]
    vertical = abs(dy) > abs(dx)
    if not vertical and abs(dx) >= 166 and all(n.get("shape", "card") == "card" for n in (source, target)):
        offset = 83 if dx > 0 else -83
        x1, y1 = source["x"] + offset, source["y"] + 4
        x2, y2 = target["x"] - offset, target["y"] + 4
    else:
        x1, y1 = anchor(source, dx, dy)
        x2, y2 = anchor(target, -dx, -dy)
    half = max(40, len(cue.get("packet", "")) * 4 + 13.5)
    for tick in range(1, 40):
        t = tick / 40
        curve = 2 * t * (1 - t) * cue.get("bend", 0)
        x = x1 + (x2 - x1) * t + (curve if vertical else 0)
        y = y1 + (y2 - y1) * t + (0 if vertical else curve)
        yield Box(x - half, y - 15, x + half, y + 15)


def inspect_scene(scene):
    warnings = []
    nodes = {node["id"]: node for node in scene["nodes"]}
    boxes = {key: node_box(node) for key, node in nodes.items()}

    def warn(code, location, message):
        warnings.append(dict(escena=scene["id"], codigo=code, elemento=location, mensaje=message))

    for key, node in nodes.items():
        if boxes[key].clipped():
            warn("fuera_del_lienzo", key, "Mueve el nodo hacia el centro o acorta su etiqueta.")
        if node.get("shape", "card") == "card" and (len(node["label"]) > 16 or len(node.get("detail", "")) > 26):
            warn("texto_largo", key, "Acorta el nombre o el detalle de la tarjeta y pasa la explicación a caption.")
    for left, right in combinations(boxes, 2):
        if boxes[left].overlaps(boxes[right]):
            warn("nodos_solapados", left, f"Separa este nodo de «{right}» para que se lean ambos.")

    table = scene.get("table")
    table_visible = False
    if table:
        x, y = table["x"], table["y"]
        area = Box(x, y, x + table["width"], y + table["height"])
        for key, box in boxes.items():
            if area.overlaps(box):
                warn("tabla_solapada", key, "Aparta la tabla del nodo o ajusta sus dimensiones.")
        rows = [table["columns"]] + [row["cells"] for row in table["rows"]]
        width = sum(24 + max(len(str(cell)) for cell in column) * 8 for column in zip(*rows))
        if width > table["width"] or 35 + 31 * len(rows) > table["height"]:
            warn("tabla_ajustada", "table", "Revisa el espacio de las celdas. Amplía la tabla o abrevia el contenido.")
        table_visible = not table.get("progressive")

    for index, cue in enumerate(scene["cues"]):
        location = f"cues[{index}]"
        if len(cue.get("concept", cue["title"])) > 24:
            warn("hito_largo", location, "Resume el hito en una o dos palabras con concept.")
        if len(cue.get("packet", "")) > 18:
            warn("paquete_largo", location, "Resume el mensaje de packet y traslada los detalles a caption.")
        if "from" in cue:
            source, target = cue["from"], cue["to"]
            path = list(packet_path(nodes[source], nodes[target], cue))
            if any(point.clipped() for point in path):
                warn("ruta_recortada", location, "Reduce la curvatura bend o acerca los extremos al centro.")
            for key, box in boxes.items():
                if key not in (source, target) and any(point.overlaps(box) for point in path):
                    warn("ruta_sobre_nodo", location, f"El paquete cruza «{key}». Ajusta bend o mueve ese nodo.")
            if table_visible and any(point.overlaps(area) for point in path):
                warn("ruta_sobre_tabla", location, "Desvía el paquete con bend o mueve la tabla.")
        if "tableRow" in cue:
            table_visible = True
    return warnings
