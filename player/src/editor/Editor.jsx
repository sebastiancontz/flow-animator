import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RotateCcw, RotateCw } from 'lucide-react';
import { icons } from '../icons.js';
import example from '../escenas.json';
import { Canvas } from './Canvas.jsx';
import { shapeTransfer } from './DiagramSurface.jsx';
import { Preview } from './Preview.jsx';
import { CueFields, Field, NodeFields, SceneFields, TableFields } from './Inspector.jsx';
import { createNode, createScene, createTable, download, fileName, readDocument } from './document.js';
import './editor.css';

const storageKey = 'flow-animator-draft-v1';
const panels = [
  ['scene', 'Escena'],
  ['nodes', 'Nodos'],
  ['cues', 'Pasos'],
  ['table', 'Tabla'],
];
const shapes = [
  ['card', 'Tarjeta'],
  ['icon', 'Círculo'],
  ['database', 'Cilindro'],
  ['table', 'Tabla'],
];
const within = (value, limit) => Math.min(Math.max(0, Math.round(value)), limit);

function Palette({ scenes, activeScene, selectScene, addScene, insert }) {
  return (
    <aside className="editor-palette" aria-label="Biblioteca">
      <section className="palette-section" aria-labelledby="shapes-heading">
        <div className="pane-heading"><h2 id="shapes-heading">Formas</h2></div>
        <div className="shape-grid">
          {shapes.map(([kind, label]) => (
            <button key={kind} type="button" draggable onClick={() => insert(kind)}
              aria-label={`Insertar ${label.toLowerCase()}`} title={`Insertar ${label.toLowerCase()}`}
              onDragStart={event => {
                event.dataTransfer.setData(shapeTransfer, kind);
                event.dataTransfer.effectAllowed = 'copy';
              }}>
              <span className={`shape-mark shape-${kind}`} aria-hidden="true">
                {kind === 'database' && <icons.database size={22} strokeWidth={1.5} />}
              </span>
              {label}
            </button>
          ))}
        </div>
      </section>
      <section className="palette-section" aria-labelledby="scenes-heading">
        <div className="pane-heading">
          <h2 id="scenes-heading">Escenas</h2>
          <button type="button" className="toolbar-icon" title="Añadir escena" aria-label="Añadir escena" onClick={addScene}>+</button>
        </div>
        <ul className="palette-scenes">
          {scenes.map((item, index) => (
            <li key={item.id}><button type="button" aria-current={index === activeScene ? 'true' : undefined}
              onClick={() => selectScene(index)} title={item.title || item.id}>
              <icons.layers size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>{item.title || item.id}</span>
            </button></li>
          ))}
        </ul>
      </section>
    </aside>
  );
}

function initialDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey));
    if (draft?.data?.scenes?.length && typeof draft.name === 'string') {
      return { data: draft.data, name: draft.name, history: [], future: [] };
    }
  } catch {
    // A fresh draft also works when browser storage is unavailable.
  }
  return { data: example, name: 'escenas', history: [], future: [] };
}

function snapshot({ data, name }) {
  return { data, name };
}

function replaceDraft(current, data, name = current.name) {
  return { data, name, history: [...current.history.slice(-39), snapshot(current)], future: [] };
}

function Editor() {
  const [draft, setDraft] = useState(initialDraft);
  const [sceneIndex, setScene] = useState(0);
  const [nodeIndex, setNode] = useState(0);
  const [cueIndex, setCue] = useState(0);
  const [panel, setPanel] = useState('scene');
  const [view, setView] = useState('canvas');
  const [quartoOpened, setQuartoOpened] = useState(false);
  const [connecting, setConnecting] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [source, setSource] = useState('');
  const [importError, setImportError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const index = Math.min(sceneIndex, draft.data.scenes.length - 1);
  const scene = draft.data.scenes[index];
  const cue = Math.min(cueIndex, scene.cues.length - 1);
  const node = Math.min(nodeIndex, scene.nodes.length - 1);
  const name = fileName(draft.name);
  const shortcode = `{{< flow-animator ${name}.json >}}`;

  useEffect(() => {
    function save() {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ data: draft.data, name: draft.name }));
        setSaveError('');
      } catch {
        setSaveError('El navegador no pudo guardar el borrador. Descarga el JSON para conservar los cambios.');
      }
    }
    const timer = setTimeout(save, 250);
    window.addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', save);
    };
  }, [draft.data, draft.name]);

  function travel(back) {
    setConnecting(null);
    setDownloadError('');
    setDraft(current => {
      const from = back ? 'history' : 'future';
      const to = back ? 'future' : 'history';
      if (!current[from].length) return current;
      return {
        ...current[from].at(-1),
        [from]: current[from].slice(0, -1),
        [to]: [...current[to], snapshot(current)],
      };
    });
  }

  function edit(write) {
    setDownloadError('');
    setConnecting(null);
    setDraft(current => {
      const data = { ...current.data, scenes: [...current.data.scenes] };
      write(data);
      return replaceDraft(current, data);
    });
  }

  function editScene(write, targetIndex = index) {
    edit(data => {
      const item = structuredClone(data.scenes[targetIndex]);
      write(item);
      data.scenes[targetIndex] = item;
    });
  }

  function select(index) {
    setConnecting(null);
    setScene(index);
    setCue(0);
    setNode(0);
  }

  function editCanvas(sceneId, nodeId, position) {
    const targetIndex = draft.data.scenes.findIndex(item => item.id === sceneId);
    if (targetIndex < 0) return;
    const targetNode = draft.data.scenes[targetIndex].nodes.findIndex(item => item.id === nodeId);
    if (nodeId && targetNode < 0) return;
    if (connecting && targetIndex === index && nodeId && !position) {
      if (connecting === nodeId) return;
      const destination = scene.nodes[targetNode];
      editScene(item => item.cues.push({
        from: connecting, to: nodeId, duration: 3, packet: 'Mensaje',
        title: 'Enviar a ' + (destination.label || nodeId),
      }));
      setCue(scene.cues.length);
      setPanel('cues');
      return;
    }
    if (index !== targetIndex) select(targetIndex);
    if (nodeId) setNode(targetNode);
    setPanel(nodeId ? 'nodes' : 'table');
    if (!position) return;
    editScene(target => {
      Object.assign(nodeId ? target.nodes[targetNode] : target.table, position);
    }, targetIndex);
  }

  function insert(kind, position) {
    if (!shapes.some(([shape]) => shape === kind)) return;
    setView('canvas');
    if (kind === 'table') {
      setPanel('table');
      if (scene.table && !position) return;
      editScene(item => {
        item.table ??= createTable();
        if (!position) return;
        const { width = 350, height = 150 } = item.table;
        item.table.x = within(position.x - width / 2, 900 - width);
        item.table.y = within(position.y - height / 2, 360 - height);
      });
      return;
    }
    editScene(item => {
      const node = { ...createNode(item.nodes, item.table), shape: kind };
      if (position) Object.assign(node, { x: within(position.x, 900), y: within(position.y, 360) });
      item.nodes.push(node);
    });
    setNode(scene.nodes.length);
    setPanel('nodes');
  }

  function addScene() {
    edit(data => data.scenes.push(createScene(data.scenes)));
    select(draft.data.scenes.length);
    setPanel('scene');
    setView('canvas');
  }

  function newFlow() {
    setDraft(current => replaceDraft(current, { scenes: [createScene([])] }, 'flujo'));
    setImportOpen(false);
    setDownloadError('');
    setView('canvas');
    setPanel('scene');
    select(0);
  }

  function accept(input, name = 'escenas') {
    try {
      const data = readDocument(input);
      setDraft(current => replaceDraft(current, data, name));
      setImportOpen(false);
      setImportError('');
      setDownloadError('');
      setPanel('scene');
      select(0);
    } catch (error) {
      setImportError(error instanceof SyntaxError ? 'No se pudo leer el JSON. Revisa la sintaxis e inténtalo de nuevo.' : error.message);
    }
  }

  async function importFile(file) {
    if (!file) return;
    try {
      accept(await file.text(), file.name.replace(/\.json$/i, ''));
    } catch {
      setImportError('No se pudo abrir el archivo.');
    }
  }

  function downloadDraft() {
    try {
      const json = JSON.stringify(draft.data, null, 2);
      readDocument(json);
      download(json + '\n', name + '.json', 'application/json');
      setDownloadError('');
    } catch (error) {
      setDownloadError(error.message);
    }
  }

  return (
    <main className="flow-editor">
      <header className="editor-top">
        <a className="editor-brand" href="?demo"><icons.workflow size={20} aria-hidden="true" /> Flow Animator</a>
        <h1 className="editor-sr-only">Editor de escenas</h1>
        <label className="editor-filename">
          <icons.document size={15} strokeWidth={1.7} aria-hidden="true" />
          <span className="editor-sr-only">Nombre del archivo JSON</span>
          <input value={draft.name} style={{ '--filename-length': draft.name.length }} onChange={event =>
            setDraft(current => ({ ...current, name: event.target.value }))} />
          <span aria-hidden="true">.json</span>
        </label>
        <div className="editor-actions file-tools">
          <button type="button" onClick={newFlow}>Nuevo flujo</button>
          <button type="button" aria-expanded={importOpen} aria-controls="import-json" onClick={() => {
            setImportOpen(!importOpen);
            setImportError('');
          }}>Importar JSON</button>
          <button type="button" className="toolbar-icon" title="Deshacer" aria-label="Deshacer"
            disabled={!draft.history.length} onClick={() => travel(true)}><RotateCcw size={16} aria-hidden="true" /></button>
          <button type="button" className="toolbar-icon" title="Rehacer" aria-label="Rehacer"
            disabled={!draft.future.length} onClick={() => travel(false)}><RotateCw size={16} aria-hidden="true" /></button>
          <button className="editor-primary" type="button" onClick={downloadDraft}>Descargar JSON</button>
        </div>
      </header>
      {saveError && <p className="editor-error" role="alert">{saveError}</p>}
      {downloadError && <p className="editor-error" role="alert">{downloadError}</p>}
      {importOpen && <form id="import-json" className="editor-import" onSubmit={event => {
        event.preventDefault();
        accept(source);
      }}>
        <Field label="Pega el JSON generado por la IA"><textarea rows={6} value={source} spellCheck="false"
          onChange={event => setSource(event.target.value)} /></Field>
        {importError && <p className="editor-error" role="alert">{importError}</p>}
        <div className="editor-actions">
          <button className="editor-primary" type="submit" disabled={!source.trim()}>Cargar JSON pegado</button>
          <label className="editor-button file-button">Abrir archivo JSON
            <input type="file" accept=".json,application/json" onChange={event => {
              importFile(event.currentTarget.files[0]);
              event.currentTarget.value = '';
            }} />
          </label>
        </div>
      </form>}
      <div className="editor-workspace">
        <Palette scenes={draft.data.scenes} activeScene={index} selectScene={select} addScene={addScene} insert={insert} />
        <div className="editor-main">
          <nav className="editor-views" aria-label="Vistas del editor">
            <button type="button" aria-pressed={view === 'canvas'} onClick={() => setView('canvas')}>Lienzo</button>
            <button type="button" aria-pressed={view === 'quarto'} onClick={() => {
              setConnecting(null);
              setQuartoOpened(true);
              setView('quarto');
            }}>Quarto</button>
            {view === 'canvas' && panel === 'nodes' && scene.nodes.length > 1 &&
              <button type="button" aria-pressed={Boolean(connecting)} onClick={() => setConnecting(connecting ? null : scene.nodes[node].id)}>
                {connecting ? 'Cancelar conexión' : 'Conectar desde este nodo'}
              </button>}
          </nav>
          {connecting && <div className="connection-hint" role="status">Selecciona el destino para añadir un envío desde {scene.nodes[node].label}.</div>}
          <Canvas hidden={view !== 'canvas'} scene={scene} appearance={draft.data.appearance} cueIndex={cue}
            selection={{ nodeId: panel === 'nodes' ? scene.nodes[node].id : null, table: panel === 'table' }}
            onCanvasEdit={editCanvas} onInsert={insert} onConceptSelect={step => {
              setConnecting(null);
              setCue(step);
              setPanel('cues');
            }} />
          {quartoOpened && <Preview hidden={view !== 'quarto'} data={draft.data} sceneIndex={index} cueIndex={cue} onCanvasEdit={editCanvas} />}
        </div>
        <aside className="editor-inspector" aria-label="Propiedades de la animación">
          <div className="pane-heading"><h2>Propiedades</h2></div>
          <nav className="editor-tabs" aria-label="Propiedades">
            {panels.map(([key, label]) => <button type="button" key={key} aria-pressed={panel === key} onClick={() => { setConnecting(null); setPanel(key); }}>{label}</button>)}
          </nav>
          <section className="inspector-fields" aria-label={panels.find(([key]) => key === panel)[1]}>
            {panel === 'scene' && <>
              <SceneFields scene={scene} editScene={editScene} data={draft.data} edit={edit} />
              <button type="button" disabled={draft.data.scenes.length === 1} onClick={() => {
                edit(data => data.scenes.splice(index, 1));
                select(Math.max(0, index - 1));
              }}>Quitar escena</button>
            </>}
            {panel === 'nodes' && <NodeFields scene={scene} index={node} select={value => { setNode(value); setConnecting(null); }} editScene={editScene} />}
            {panel === 'cues' && <CueFields scene={scene} index={cue} select={setCue} editScene={editScene} />}
            {panel === 'table' && <TableFields scene={scene} editScene={editScene} />}
          </section>
          <details className="editor-export">
            <summary>Insertar en Quarto</summary>
            <input className="shortcode" aria-label="Shortcode de Quarto" readOnly value={shortcode} onFocus={event => event.target.select()} />
            <p>Guarda el JSON junto al documento <code>.qmd</code>.</p>
          </details>
        </aside>
      </div>
    </main>
  );
}

export function mountEditor(element) {
  createRoot(element).render(<Editor />);
}
