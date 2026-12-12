import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronsRight, Maximize, Minimize, Pause, Play, RotateCcw, SkipBack } from 'lucide-react';
import './player.css';

import { icons } from './icons.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const unit = value => clamp(value, 0, 1);
const smooth = t => t * t * (3 - 2 * t);
const easings = {
  linear: t => t,
  smooth,
  out: t => 1 - (1 - t) ** 3,
};
const actions = {
  send: t => ({ y: -9 * t, scale: 1 + .05 * t, ring: 0 }),
  think: (t, position) => ({ y: -4 * t, scale: 1 + .065 * t * Math.sin(position * 5 * Math.PI) ** 2, ring: .35 * t }),
  receive: (t, position) => ({ y: -6 * t, scale: 1 + .075 * t, ring: t * (1 - position) }),
  flash: (t, position) => ({ y: 0, scale: 1 + .045 * t, ring: t * (1 - position) }),
};

const nodeBounds = {
  card: { x: 83, top: 53, bottom: 52 },
  icon: { x: 34, top: 34, bottom: 79 },
  database: { x: 36, top: 34, bottom: 79 },
};
const nodeShape = node => Object.hasOwn(nodeBounds, node.shape) ? node.shape : 'card';

function compileMotion(cue) {
  const { lead = .24, hold = .66, crossfade = .35, easing = 'smooth' } = cue.transition ?? {};
  const leadTime = clamp(lead, 0, cue.duration * .4);
  const holdTime = clamp(hold, 0, cue.duration * .4);
  return {
    lead: leadTime,
    travel: cue.duration - leadTime - holdTime,
    crossfade: clamp(crossfade, 0, cue.duration / 2),
    ease: easings[easing] ?? smooth,
  };
}

function sampleAction(step, action, time) {
  const elapsed = time - step.start;
  const fallbackStart = action.kind === 'receive' ? step.motion.lead + step.motion.travel - .15 : 0;
  const elapsedAction = elapsed - (action.at ?? fallbackStart);
  const position = unit(elapsedAction / (action.duration ?? 1));
  const strength = (action.strength ?? 1) * Math.sin(Math.PI * position);
  return actions[action.kind](strength, position);
}


function anchor(node, dx, dy, maxDistance = .45) {
  const bounds = nodeBounds[nodeShape(node)];
  const distance = Math.min(maxDistance, bounds.x / Math.abs(dx), (dy < 0 ? bounds.top : bounds.bottom) / Math.abs(dy));
  return { x: node.x + dx * distance, y: node.y + dy * distance };
}

function routeBetween(from, to, bend = 0) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const direction = Math.sign(dx);
  const legacy = nodeShape(from) === 'card' && nodeShape(to) === 'card' && Math.abs(dx) >= 166 && Math.abs(dx) >= Math.abs(dy);
  const start = legacy ? { x: from.x + direction * 83, y: from.y + 4 } : anchor(from, dx, dy);
  const end = legacy ? { x: to.x - direction * 83, y: to.y + 4 } : anchor(to, -dx, -dy);
  const vertical = Math.abs(dy) > Math.abs(dx);
  const control = {
    x: (start.x + end.x) / 2 + (vertical ? bend : 0),
    y: (start.y + end.y) / 2 + (vertical ? 0 : bend),
  };
  return {
    d: `M${start.x} ${start.y} Q${control.x} ${control.y} ${end.x} ${end.y}`,
    pointAt(t) {
      const u = 1 - t;
      return {
        x: u * u * start.x + 2 * u * t * control.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * control.y + t * t * end.y,
      };
    },
  };
}

function compileTable(table, nodes, title) {
  if (table == null) return null;
  if (typeof table.title !== 'string' || !table.title.trim()
    || !Array.isArray(table.columns) || !table.columns.length || table.columns.some(column => typeof column !== 'string' || !column.trim())
    || !Array.isArray(table.rows) || !table.rows.length) {
    throw new Error(`Revisa el título, las columnas y las filas de la tabla en «${title}».`);
  }
  const ids = new Set();
  for (const row of table.rows) {
    if (!row || typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id)
      || !Array.isArray(row.cells) || row.cells.length !== table.columns.length
      || row.cells.some(cell => typeof cell !== 'string' && !Number.isFinite(cell))) {
      throw new Error(`Revisa los identificadores y las celdas de la tabla en «${title}».`);
    }
    ids.add(row.id);
  }
  const { x = 275, y = 190, width = 350, height = 150, anchor } = table;
  if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0
    || x + width > 900 || y + height > 360 || (anchor != null && !nodes.has(anchor))) {
    throw new Error(`Revisa la posición y el nodo de referencia de la tabla en «${title}».`);
  }
  return { ...table, x, y, width, height, anchorNode: nodes.get(anchor), rowIds: ids };
}

export function compileScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0) throw new Error('Agrega al menos una escena.');
  return scenes.map(scene => {
    if (!scene?.id || !Array.isArray(scene.nodes) || !Array.isArray(scene.cues) || !scene.cues.length) {
      throw new Error('Cada escena necesita un id, nodos y al menos un paso.');
    }
    const nodes = new Map(scene.nodes.map(node => [node.id, node]));
    if (nodes.size !== scene.nodes.length || scene.nodes.some(node => !node.id || !Number.isFinite(node.x) || !Number.isFinite(node.y))) {
      throw new Error(`Revisa los identificadores y las coordenadas de «${scene.title}».`);
    }
    const table = compileTable(scene.table, nodes, scene.title);
    let duration = 0;
    let currentRow;
    let visibleRows = new Set();
    const cues = scene.cues.map(cue => {
      const from = nodes.get(cue.from);
      const to = nodes.get(cue.to);
      const focused = cue.focus != null;
      const target = focused ? nodes.get(cue.focus) : to;
      const validNodes = focused ? target && cue.from == null && cue.to == null : from && to && from !== to;
      if (!validNodes || !Number.isFinite(cue.duration) || cue.duration <= 0) {
        throw new Error(`Cada paso en «${scene.title}» necesita un nodo en focus o dos extremos distintos y una duración positiva.`);
      }
      if (cue.tableRow != null && !table?.rowIds.has(cue.tableRow)) {
        throw new Error(`Revisa la fila de tabla de «${cue.title}» en «${scene.title}».`);
      }
      const motion = compileMotion(cue);
      const nodeActions = cue.actions ?? (focused
        ? [{ node: cue.focus, kind: 'think' }]
        : [{ node: cue.from, kind: 'send' }, { node: cue.to, kind: 'receive' }]);
      if (!Array.isArray(nodeActions) || nodeActions.some(action => !nodes.has(action.node)
        || !Object.hasOwn(actions, action.kind)
        || (action.duration !== undefined && (!Number.isFinite(action.duration) || action.duration <= 0))
        || (action.at !== undefined && !Number.isFinite(action.at))
        || (action.strength !== undefined && (!Number.isFinite(action.strength) || action.strength < 0 || action.strength > 2)))) {
        throw new Error(`Revisa las acciones de nodo en «${scene.title}».`);
      }
      const start = duration;
      duration += cue.duration;
      const previousRow = currentRow;
      const previousRows = visibleRows;
      currentRow = cue.tableRow ?? previousRow;
      if (table?.progressive && currentRow && !visibleRows.has(currentRow)) visibleRows = new Set([...visibleRows, currentRow]);
      return {
        ...cue, start, motion, nodeActions, previousRow, currentRow, previousRows, visibleRows,
        route: focused ? null : routeBetween(from, to, cue.bend), color: target.color ?? 'var(--trazo-node-default)',
      };
    });
    const routes = new Map(cues.filter(cue => cue.route).map(cue => [cue.route.d, cue.route]));
    return { ...scene, table, duration, cues, routes: [...routes.values()] };
  });
}

function NodeGlyph({ node, ring }) {
  const shape = nodeShape(node);
  const Icon = Object.hasOwn(icons, node.icon) ? icons[node.icon] : icons.bot;
  return shape === 'card' ? <>
    {ring > .001 && <rect className="node-ring" x="-92" y="-62" width="184" height="123" rx="24" strokeWidth="2" opacity={ring} />}
    <rect className="node-shadow" x="-83" y="-45" width="166" height="105" rx="18" />
    <rect className="node-face" x="-83" y="-53" width="166" height="105" rx="18" />
    <circle className="node-halo" cy="-22" r="19" opacity=".15" />
    <Icon className="node-icon" x={-12} y={-34} width={24} height={24} strokeWidth={1.8} aria-hidden="true" />
    <text y="17" className="node-label">{node.label}</text>
    <text y="36" className="node-detail">{node.detail}</text>
  </> : <>
    {ring > .001 && <circle className="node-ring" r="44" strokeWidth="3" opacity={ring} />}
    {shape === 'database' ? <>
      <path className="node-face" d="M-36 -23 V23 A36 11 0 0 0 36 23 V-23 Z" />
      <ellipse className="node-face" cy="-23" rx="36" ry="11" />
      <path className="database-lines" d="M-36 -7 A36 11 0 0 0 36 -7 M-36 8 A36 11 0 0 0 36 8" />
    </> : <>
      <circle className="node-face" r="34" />
      <Icon className="node-icon" x={-17} y={-17} width={34} height={34} strokeWidth={1.8} aria-hidden="true" />
    </>}
    <text y="57" className="node-label">{node.label}</text>
    <text y="76" className="node-detail">{node.detail}</text>
  </>;
}

function Stage({ scene, cueIndex, time, arrived, reducedMotion, gridVisible, editorSelection }) {
  const grid = useId();
  const cue = scene.cues[cueIndex];
  const previous = scene.cues[cueIndex - 1];
  const elapsed = time - cue.start;
  const { lead, travel, ease, crossfade } = cue.motion;
  const motion = unit((elapsed - lead) / travel);
  const progress = ease(motion);
  const packet = cue.route?.pointAt(reducedMotion ? .5 : progress);
  const packetOpacity = reducedMotion
    ? Number(motion > 0 && !arrived)
    : Math.min(unit(motion * 12), unit((1 - motion) * 12));
  const fade = crossfade ? smooth(unit(elapsed / crossfade)) : 1;
  const packetWidth = Math.max(80, (cue.packet?.length ?? 0) * 8 + 27);
  const visibleSteps = previous ? [previous, cue] : [cue];
  const showCueResult = cue.focus != null || arrived;
  return (
    <svg className="stage-svg" data-scene-id={scene.id} viewBox="0 0 900 360" role={scene.table ? 'group' : 'img'} aria-label={scene.objective ?? scene.title}>
      <defs><pattern id={grid} width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" className="grid-dot" /></pattern></defs>
      {gridVisible && <rect width="900" height="360" fill={`url(#${grid})`} />}
      {scene.routes.map(route => <path key={route.d} d={route.d} className="route" />)}
      {previous?.route && fade < 1 && <path d={previous.route.d} style={{ stroke: previous.color }} opacity={1 - fade} className="trail" />}
      {cue.route && (reducedMotion || progress > 0) && <path d={cue.route.d} pathLength="1" style={{ stroke: cue.color }} strokeDasharray={reducedMotion ? undefined : `${progress} 1`} className="trail" />}
      {scene.nodes.map(node => {
        const color = node.color ?? 'var(--trazo-node-default)';
        const active = node.id === (cue.focus ?? (arrived ? cue.to : cue.from));
        const pose = { y: 0, scale: 1, ring: 0 };
        if (!reducedMotion) {
          for (const step of visibleSteps) {
            for (const action of step.nodeActions) {
              if (action.node !== node.id) continue;
              const effect = sampleAction(step, action, time);
              pose.y += effect.y;
              pose.scale += effect.scale - 1;
              pose.ring = Math.max(pose.ring, effect.ring);
            }
          }
        }
        return (
          <g key={node.id} data-node-id={node.id} data-selected={node.id === editorSelection?.nodeId || undefined} data-shape={nodeShape(node)} transform={`translate(${node.x} ${node.y + pose.y}) scale(${pose.scale})`} className={active ? 'node active' : 'node'} style={{ '--node-color': color }}>
            <NodeGlyph node={node} ring={pose.ring} />
          </g>
        );
      })}
      {packet && packetOpacity > 0 && (
        <g className="packet" opacity={packetOpacity} transform={`translate(${packet.x} ${packet.y})`}>
          <rect x={-packetWidth / 2} y="-15" width={packetWidth} height="30" rx="15" style={{ fill: cue.color }} />
          <text y="4.5">{cue.packet}</text>
        </g>
      )}
      {scene.table && <SceneTable table={scene.table} selected={editorSelection?.table}
        activeRow={showCueResult ? cue.currentRow : cue.previousRow}
        visibleRows={showCueResult ? cue.visibleRows : cue.previousRows} />}
      <title>{cue.title}</title>
    </svg>
  );
}

function IconButton({ icon: Icon, label, className, onClick }) {
  return (
    <button type="button" className={className ? 'icon-button ' + className : 'icon-button'} onClick={onClick} aria-label={label} title={label}>
      <Icon size="1.25em" strokeWidth={2} aria-hidden="true" />
    </button>
  );
}

function SceneTable({ table, activeRow, visibleRows, selected }) {
  const { x, y, width, height, anchorNode } = table;
  const rows = table.progressive && !selected ? table.rows.filter(row => visibleRows.has(row.id)) : table.rows;
  if (!rows.length) return null;
  const edge = anchorNode && {
    x: clamp(anchorNode.x, x, x + width),
    y: clamp(anchorNode.y, y, y + height),
  };
  const above = edge?.y === y + height;
  const tip = edge && anchor(anchorNode, edge.x - anchorNode.x, edge.y - anchorNode.y, 1);
  return (
    <g className="scene-evidence" data-scene-table="" data-selected={selected || undefined}>
      {tip && <line className="table-leader" x1={edge.x} y1={edge.y} x2={tip.x} y2={tip.y} />}
      <foreignObject x={x} y={y} width={width} height={height}>
        <div className={above ? 'scene-table-wrap above' : 'scene-table-wrap'}>
          <table className="scene-table">
            <caption>{table.title}</caption>
            <thead><tr>{table.columns.map((column, index) => <th key={index} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {rows.map(row => <tr key={row.id} aria-current={row.id === activeRow ? 'true' : undefined}>
                {row.cells.map((cell, index) => index === 0
                  ? <th key={index} scope="row">{cell}</th>
                  : <td key={index}>{cell}</td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
      </foreignObject>
    </g>
  );
}

function ConceptTimeline({ scene, cueIndex, time, onSeek, onConceptSelect }) {
  const scroll = useRef(null);
  const cue = scene.cues[cueIndex];
  const count = scene.cues.length;
  const total = count - .5;
  const position = cueIndex + unit((time - cue.start) / cue.duration) * (cueIndex === count - 1 ? .5 : 1);

  useEffect(() => {
    const viewport = scroll.current;
    const marker = viewport.querySelector('[aria-current="step"]').getBoundingClientRect();
    const box = viewport.getBoundingClientRect();
    if (marker.left < box.left) viewport.scrollLeft += marker.left - box.left - 8;
    if (marker.right > box.right) viewport.scrollLeft += marker.right - box.right + 8;
  }, [scene.id, cueIndex]);

  function seek(event) {
    const offset = event.target.valueAsNumber;
    const index = Math.floor(offset);
    const step = scene.cues[index];
    onSeek(step.start + (offset - index) * step.duration * (index === count - 1 ? 2 : 1));
  }

  return (
    <nav className="concept-scroll" ref={scroll} aria-label="Línea temporal de conceptos">
      <div className="concept-timeline" style={{ '--cue-count': count, '--cue-progress': `${position / total * 100}%` }}>
        <label className="concept-rail">
          <span className="visually-hidden">Posición en la escena</span>
          <input type="range" min="0" max={total} step="any" value={position}
            aria-valuetext={`${time.toFixed(1).replace('.', ',')} s · ${cue.concept ?? cue.title}`} onChange={seek} />
        </label>
        <ol>
          {scene.cues.map((step, index) => (
            <li key={step.start} data-passed={index < cueIndex || undefined}>
              <button type="button" aria-current={index === cueIndex ? 'step' : undefined} onClick={() => {
                onSeek(step.start);
                onConceptSelect?.(index);
              }} title={step.title}>
                <span className="concept-marker" aria-hidden="true" />
                <span>{step.concept ?? step.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

function Player({ scenes, autoPlay, seamless, headingLevel, appearance, controls, compact, caption, start, editorSelection, onConceptSelect }) {
  const Heading = 'h' + headingLevel;
  const shell = useRef(null);
  const timeline = useRef(start);
  const initialPosition = useRef(start);
  const { scene: startScene, time: startTime } = start;
  const [position, setPosition] = useState(timeline.current);
  const [playing, setPlaying] = useState(autoPlay);
  const isPlaying = !controls || playing;
  const [rate, setRate] = useState(1);
  const [continuous, setContinuous] = useState(seamless);
  const [fullscreen, setFullscreen] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (initialPosition.current.scene === startScene && initialPosition.current.time === startTime) return;
    const next = { scene: startScene, time: startTime };
    initialPosition.current = next;
    timeline.current = next;
    setPosition(next);
    setPlaying(autoPlay);
  }, [startScene, startTime, autoPlay]);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  const scene = scenes[position.scene];
  const cueIndex = scene.cues.findLastIndex(cue => cue.start <= position.time);
  const cue = scene.cues[cueIndex];
  const arrived = position.time >= cue.start + cue.motion.lead + cue.motion.travel;

  function go(sceneIndex, time = 0) {
    const next = { scene: sceneIndex, time: clamp(time, 0, scenes[sceneIndex].duration) };
    timeline.current = next;
    setPosition(next);
  }

  useEffect(() => {
    if (!isPlaying) return;
    let frame;
    let previous;
    function tick(now) {
      const current = timeline.current;
      const duration = scenes[current.scene].duration;
      const elapsed = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.1);
      previous = now;
      const next = current.time + elapsed * rate;
      if (next >= duration) {
        const hasNext = current.scene < scenes.length - 1;
        if (!controls || (continuous && hasNext)) {
          go(hasNext ? current.scene + 1 : 0, next - duration);
        } else {
          go(current.scene, duration);
          setPlaying(false);
          return;
        }
      } else {
        go(current.scene, next);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, rate, continuous, scenes, controls]);

  useEffect(() => {
    const owner = shell.current.ownerDocument;
    const sync = () => setFullscreen(owner.fullscreenElement === shell.current);
    owner.addEventListener('fullscreenchange', sync);
    return () => owner.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    if (!presentation) return;
    const owner = shell.current.ownerDocument;
    const exit = event => { if (event.key === 'Escape') setPresentation(false); };
    owner.addEventListener('keydown', exit);
    return () => owner.removeEventListener('keydown', exit);
  }, [presentation]);

  async function togglePresentation() {
    const owner = shell.current.ownerDocument;
    if (presentation) { setPresentation(false); return; }
    if (fullscreen) { await owner.exitFullscreen(); return; }
    try {
      if (!owner.fullscreenEnabled) throw new Error('Fullscreen unavailable');
      await shell.current.requestFullscreen();
    } catch {
      setPresentation(true);
    }
  }
  function togglePlayback() {
    if (!playing && position.time >= scene.duration) go(position.scene);
    setPlaying(!playing);
  }
  function selectScene(index) {
    setPlaying(false);
    go(index);
  }

  const timeLabel = value => value.toFixed(1).replace('.', ',') + ' s';
  return (
    <div role="region" className={['scene-player', compact && 'compact', !controls && !caption && 'stage-only', presentation && 'presenting'].filter(Boolean).join(' ')} ref={shell}
      data-theme={appearance.theme === 'dark' ? 'dark' : 'light'}
      style={{ '--trazo-background': appearance.background || 'transparent',
        '--trazo-stage': appearance.stageBackground || 'transparent' }}
      aria-label="Reproductor de escenas">
      {compact ? <Heading className="visually-hidden">{scene.title}</Heading> : <header className="player-header">
        <div><Heading className="scene-title">{scene.title}</Heading><p>{scene.objective}</p></div>
        {controls && (fullscreen || presentation
          ? <IconButton icon={Minimize} label="Salir de presentación" onClick={togglePresentation} />
          : <IconButton icon={Maximize} label="Presentar" onClick={togglePresentation} />)}
      </header>}
      {controls && <nav className="scene-tabs" aria-label="Escenas">
        {scenes.map((item, index) => <button type="button" key={item.id} aria-current={index === position.scene ? 'true' : undefined} onClick={() => selectScene(index)}>{item.title}</button>)}
      </nav>}
      <div className="frame">
        <div className={scene.table ? 'stage-wrap stage-with-table' : 'stage-wrap'} key={scene.id}
          tabIndex={scene.table ? 0 : undefined} role={scene.table ? 'region' : undefined}
          aria-label={scene.table ? 'Lienzo de la animación' : undefined}>
          <Stage scene={scene} cueIndex={cueIndex} time={position.time} arrived={arrived} reducedMotion={reducedMotion} gridVisible={appearance.grid === true} editorSelection={editorSelection} />
        </div>
        <div className={caption ? 'caption' : 'caption visually-hidden'} aria-live="polite">
          <div key={cue.start + ':' + scene.id} className="caption-copy" style={{ '--caption-transition': `${cue.motion.crossfade}s` }}>
            <strong>{cue.title}</strong><p>{cue.caption}</p>
          </div>
        </div>
      </div>
      {controls && <>
        <ConceptTimeline scene={scene} cueIndex={cueIndex} time={position.time} onConceptSelect={onConceptSelect}
          onSeek={time => { setPlaying(false); go(position.scene, time); }} />
        <div className="transport">
          {playing
            ? <IconButton icon={Pause} label="Pausar" className="play" onClick={togglePlayback} />
            : position.time >= scene.duration
              ? <IconButton icon={RotateCcw} label="Repetir escena" className="play" onClick={togglePlayback} />
              : <IconButton icon={Play} label={position.time > 0 ? 'Continuar' : 'Reproducir'} className="play" onClick={togglePlayback} />}
          <IconButton icon={SkipBack} label="Reiniciar" onClick={() => { setPlaying(false); go(position.scene); }} />
          <span className="time">{timeLabel(position.time)} / {timeLabel(scene.duration)}</span>
          <label><span className="visually-hidden">Velocidad</span><select value={rate} onChange={event => setRate(Number(event.target.value))}><option value=".5">0,5×</option><option value="1">1×</option><option value="1.5">1,5×</option><option value="2">2×</option></select></label>
          <label className="continuous" title="Seguir a la siguiente escena"><input type="checkbox" checked={continuous} onChange={event => setContinuous(event.target.checked)} /><ChevronsRight size="1.25em" strokeWidth={2} aria-hidden="true" /><span className="visually-hidden">Seguir a la siguiente escena</span></label>
        </div>
      </>}
    </div>
  );
}

/** Recibe un arreglo de escenas procedente de JSON. */
export function ScenePlayer({ scenes, appearance = {}, autoPlay = false, seamless = true, headingLevel = 1, controls = true, compact = false, caption = true, initialScene = 0, initialCue = 0, editorSelection, onConceptSelect }) {
  const result = useMemo(() => {
    try { return { scenes: compileScenes(scenes) }; }
    catch (error) { return { error: error.message }; }
  }, [scenes]);
  if (result.error) return <p role="alert">{result.error}</p>;
  const sceneIndex = Number.isInteger(initialScene) ? clamp(initialScene, 0, result.scenes.length - 1) : 0;
  const cueIndex = Number.isInteger(initialCue) ? clamp(initialCue, 0, result.scenes[sceneIndex].cues.length - 1) : 0;
  const start = { scene: sceneIndex, time: result.scenes[sceneIndex].cues[cueIndex].start };
  const timelineKey = JSON.stringify([scenes, sceneIndex]);
  return <Player key={timelineKey} scenes={result.scenes} start={start} autoPlay={autoPlay} seamless={seamless} controls={controls !== false} compact={compact === true} caption={caption !== false} appearance={appearance ?? {}} headingLevel={Number.isInteger(headingLevel) ? clamp(headingLevel, 1, 6) : 1} editorSelection={editorSelection} onConceptSelect={typeof onConceptSelect === 'function' ? onConceptSelect : undefined} />;
}
