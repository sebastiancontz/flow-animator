import { compileScenes } from '../ScenePlayer.jsx';

export function readDocument(source) {
  const parsed = JSON.parse(source.replace(/^\uFEFF/, ''));
  const value = parsed?.structuredContent ?? parsed;
  const data = Array.isArray(value) ? { scenes: value } : value;
  if (!data || typeof data !== 'object' || !Array.isArray(data.scenes)) {
    throw new Error('El JSON debe incluir un arreglo de escenas.');
  }
  compileScenes(data.scenes);
  for (const scene of data.scenes) {
    checkText(scene, ['id', 'title', 'objective']);
    for (const node of scene.nodes) checkText(node, ['id', 'label', 'detail', 'color', 'icon', 'shape']);
    for (const cue of scene.cues) checkText(cue, ['title', 'concept', 'caption', 'packet']);
  }
  if (new Set(data.scenes.map(scene => scene.id)).size !== data.scenes.length) {
    throw new Error('Los identificadores de escena deben ser únicos.');
  }
  return data;
}

function checkText(item, keys) {
  for (const key of keys) {
    if (item[key] != null && typeof item[key] !== 'string') {
      throw new Error(`El campo «${key}» debe ser texto.`);
    }
  }
}

export function newId(items, prefix) {
  const ids = new Set(items.map(item => item.id));
  let index = 1;
  while (ids.has(`${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

export function createNode(nodes, table) {
  const index = nodes.length;
  const slots = [100, 255].flatMap(y => [120, 340, 560, 780].map(x => ({ x, y })));
  const { x = 275, y = 190, width = 350, height = 150 } = table ?? {};
  const available = slots.filter(slot => !table || slot.x + 90 <= x || slot.x - 90 >= x + width
    || slot.y + 85 <= y || slot.y - 60 >= y + height);
  const distance = slot => Math.min(...nodes.map(node =>
    Math.max(Math.abs(node.x - slot.x) / 175, Math.abs(node.y - slot.y) / 140)));
  const candidates = available.length ? available : slots;
  const position = nodes.length ? candidates.sort((a, b) => distance(b) - distance(a))[0] : candidates[0];
  return {
    id: newId(nodes, 'nodo'), label: `Nodo ${index + 1}`, shape: 'icon',
    ...position,
  };
}

export function createScene(scenes) {
  const nodes = [createNode([])];
  nodes.push(createNode(nodes));
  for (const node of nodes) node.y = 180;
  return {
    id: newId(scenes, 'escena'), title: `Escena ${scenes.length + 1}`, nodes,
    cues: [{ from: nodes[0].id, to: nodes[1].id, duration: 3, title: 'Enviar un mensaje', packet: 'Mensaje' }],
  };
}

export function createTable() {
  return {
    title: 'Resultados', x: 275, y: 185, width: 350, height: 150,
    columns: ['Concepto', 'Resultado'],
    rows: [{ id: 'fila-1', cells: ['Consulta', 'Disponible'] }],
  };
}

export function fileName(name) {
  const normalized = name.trim().replace(/\.json$/i, '').replace(/[^\p{L}\p{N}_.-]+/gu, '-').replace(/^\.+/, '');
  return normalized || 'flujo';
}

export function download(text, name, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
