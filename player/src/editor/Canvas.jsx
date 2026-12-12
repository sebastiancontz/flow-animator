import React, { useMemo, useState } from 'react';
import { ScenePlayer } from '../ScenePlayer.jsx';
import { DiagramSurface } from './DiagramSurface.jsx';

export function Canvas({ scene, appearance, cueIndex, selection, onCanvasEdit, onConceptSelect, onInsert, hidden }) {
  const [zoom, setZoom] = useState('fit');
  const [grid, setGrid] = useState(true);
  const scenes = useMemo(() => [scene], [scene]);
  const width = zoom === 'fit' ? 'min(100%, 900px)' : `${900 * Number(zoom)}px`;

  return (
    <section hidden={hidden} className="editor-canvas" aria-label="Lienzo de edición" data-grid={grid} style={{ '--canvas-width': width }}>
      <div className="canvas-tools">
        <span className="canvas-name">{scene.title || scene.id}</span>
        <div className="editor-actions">
          <button type="button" className="tool-toggle" aria-pressed={grid} onClick={() => setGrid(!grid)}>
            <span className="tool-grid" aria-hidden="true" /> Cuadrícula
          </button>
          <select aria-label="Zoom del lienzo" value={zoom} onChange={event => setZoom(event.target.value)}>
            <option value="fit">Ajustar</option>
            <option value=".75">75 %</option>
            <option value="1">100 %</option>
            <option value="1.25">125 %</option>
            <option value="1.5">150 %</option>
          </select>
        </div>
      </div>
      {!hidden && <DiagramSurface className="canvas-player" scenes={scenes} onCanvasEdit={onCanvasEdit} onInsert={onInsert}>
        <ScenePlayer scenes={scenes} appearance={{ ...appearance, theme: 'light', grid: false, background: 'transparent', stageBackground: 'transparent' }}
          controls compact caption={false} autoPlay={false} initialCue={cueIndex}
          editorSelection={selection} onConceptSelect={onConceptSelect} />
      </DiagramSurface>}
      <div className="canvas-status">
        <span>900 × 360</span>
        <span>{scene.nodes.length} {scene.nodes.length === 1 ? 'nodo' : 'nodos'} · {scene.cues.length} {scene.cues.length === 1 ? 'paso' : 'pasos'}</span>
      </div>
    </section>
  );
}
