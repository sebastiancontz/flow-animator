import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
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


function routeBetween(from, to, bend = 0) {
  const direction = Math.sign(to.x - from.x);
  const start = { x: from.x + direction * 83, y: from.y + 4 };
  const end = { x: to.x - direction * 83, y: to.y + 4 };
  const control = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2 + bend,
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

function compileScenes(scenes) {
  if (!Array.isArray(scenes) || scenes.length === 0) throw new Error('Agrega al menos una escena.');
  return scenes.map(scene => {
    if (!scene?.id || !Array.isArray(scene.nodes) || !Array.isArray(scene.cues) || !scene.cues.length) {
      throw new Error('Cada escena necesita un id, nodos y al menos un paso.');
    }
    const nodes = new Map(scene.nodes.map(node => [node.id, node]));
    if (nodes.size !== scene.nodes.length || scene.nodes.some(node => !node.id || !Number.isFinite(node.x) || !Number.isFinite(node.y))) {
      throw new Error(`Revisa los identificadores y las coordenadas de «${scene.title}».`);
    }
    let duration = 0;
    const cues = scene.cues.map(cue => {
      const from = nodes.get(cue.from);
      const to = nodes.get(cue.to);
      if (!from || !to || from === to || !Number.isFinite(cue.duration) || cue.duration <= 0) {
        throw new Error(`Revisa los extremos y la duración de un paso en «${scene.title}».`);
      }
      const motion = compileMotion(cue);
      const nodeActions = cue.actions ?? [{ node: cue.from, kind: 'send' }, { node: cue.to, kind: 'receive' }];
      if (!Array.isArray(nodeActions) || nodeActions.some(action => !nodes.has(action.node)
        || !Object.hasOwn(actions, action.kind)
        || (action.duration !== undefined && (!Number.isFinite(action.duration) || action.duration <= 0))
        || (action.at !== undefined && !Number.isFinite(action.at))
        || (action.strength !== undefined && (!Number.isFinite(action.strength) || action.strength < 0 || action.strength > 2)))) {
        throw new Error(`Revisa las acciones de nodo en «${scene.title}».`);
      }
      const start = duration;
      duration += cue.duration;
      return { ...cue, start, motion, nodeActions, route: routeBetween(from, to, cue.bend), color: to.color ?? '#88f4cc' };
    });
    return { ...scene, duration, cues };
  });
}

function Stage({ scene, cueIndex, time, reducedMotion, gridVisible }) {
  const grid = useId();
  const cue = scene.cues[cueIndex];
  const previous = scene.cues[cueIndex - 1];
  const elapsed = time - cue.start;
  const { lead, travel, ease, crossfade } = cue.motion;
  const motion = unit((elapsed - lead) / travel);
  const progress = ease(motion);
  const packet = cue.route.pointAt(progress);
  const packetOpacity = Math.min(unit(motion * 12), unit((1 - motion) * 12));
  const arrived = motion === 1;
  const fade = crossfade ? smooth(unit(elapsed / crossfade)) : 1;
  const packetWidth = Math.max(80, (cue.packet?.length ?? 0) * 8 + 27);
  const routes = new Map(scene.cues.map(step => [step.route.d, step.route]));
  const visibleSteps = previous ? [previous, cue] : [cue];
  return (
    <svg className="stage-svg" viewBox="0 0 900 360" role="img" aria-label={scene.objective ?? scene.title}>
      <defs><pattern id={grid} width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" className="grid-dot" /></pattern></defs>
      {gridVisible && <rect width="900" height="360" fill={`url(#${grid})`} />}
      {[...routes.values()].map(route => <path key={route.d} d={route.d} className="route" />)}
      {previous && fade < 1 && <path d={previous.route.d} stroke={previous.color} opacity={1 - fade} className="trail" />}
      {progress > 0 && <path d={cue.route.d} pathLength="1" stroke={cue.color} strokeDasharray={`${progress} 1`} className="trail" />}
      {scene.nodes.map(node => {
        const color = node.color ?? '#88f4cc';
        const Icon = Object.hasOwn(icons, node.icon) ? icons[node.icon] : icons.bot;
        const active = node.id === (arrived ? cue.to : cue.from);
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
          <g key={node.id} transform={`translate(${node.x} ${node.y + pose.y}) scale(${pose.scale})`} className={active ? 'node active' : 'node'} style={{ '--node-color': color }}>
            {pose.ring > .001 && <rect x="-92" y="-62" width="184" height="123" rx="24" fill="none" stroke={color} strokeWidth="2" opacity={pose.ring} />}
            <rect className="node-shadow" x="-83" y="-45" width="166" height="105" rx="18" />
            <rect className="node-face" x="-83" y="-53" width="166" height="105" rx="18" />
            <circle cy="-22" r="19" fill={color} opacity=".15" />
            <Icon x={-12} y={-34} width={24} height={24} color={color} strokeWidth={1.8} aria-hidden="true" />
            <text y="17" className="node-label">{node.label}</text>
            <text y="36" className="node-detail">{node.detail}</text>
          </g>
        );
      })}
      {packetOpacity > 0 && (
        <g className="packet" opacity={packetOpacity} transform={`translate(${packet.x} ${packet.y})`}>
          <rect x={-packetWidth / 2} y="-15" width={packetWidth} height="30" rx="15" fill={cue.color} />
          <text y="4.5">{cue.packet}</text>
        </g>
      )}
      <title>{cue.title}</title>
    </svg>
  );
}

function Player({ scenes, autoPlay, seamless, headingLevel, appearance, controls }) {
  const Heading = 'h' + headingLevel;
  const shell = useRef(null);
  const timeline = useRef({ scene: 0, time: 0 });
  const [position, setPosition] = useState(timeline.current);
  const [playing, setPlaying] = useState(autoPlay);
  const isPlaying = !controls || playing;
  const [rate, setRate] = useState(1);
  const [continuous, setContinuous] = useState(seamless);
  const [fullscreen, setFullscreen] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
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
    const sync = () => setFullscreen(document.fullscreenElement === shell.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    if (!presentation) return;
    const exit = event => { if (event.key === 'Escape') setPresentation(false); };
    document.addEventListener('keydown', exit);
    return () => document.removeEventListener('keydown', exit);
  }, [presentation]);

  async function togglePresentation() {
    if (presentation) { setPresentation(false); return; }
    if (fullscreen) { await document.exitFullscreen(); return; }
    try {
      if (!document.fullscreenEnabled) throw new Error('Fullscreen unavailable');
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
    <section className={presentation ? 'scene-player presenting' : 'scene-player'} ref={shell}
      data-theme={appearance.theme === 'dark' ? 'dark' : 'light'}
      style={{ '--trazo-background': appearance.background || 'transparent',
        '--trazo-stage': appearance.stageBackground || 'transparent' }}
      aria-label="Reproductor de escenas">
      <header className="player-header">
        <div><Heading className="scene-title">{scene.title}</Heading><p>{scene.objective}</p></div>
        {controls && <button type="button" onClick={togglePresentation}>{fullscreen || presentation ? 'Salir de presentación' : 'Presentar'}</button>}
      </header>
      {controls && <nav className="scene-tabs" aria-label="Escenas">
        {scenes.map((item, index) => <button type="button" key={item.id} aria-current={index === position.scene ? 'true' : undefined} onClick={() => selectScene(index)}>{item.title}</button>)}
      </nav>}
      <div className="frame">
        <div className="stage-wrap" key={scene.id}>
          <Stage scene={scene} cueIndex={cueIndex} time={position.time} reducedMotion={reducedMotion} gridVisible={appearance.grid === true} />
        </div>
        <div className="caption" aria-live="polite"><div key={cueIndex} className="caption-copy" style={{ '--caption-transition': `${cue.motion.crossfade}s` }}><strong>{cue.title}</strong><p>{cue.caption}</p></div></div>
      </div>
      {controls && <>
        <div className="transport">
          <button type="button" className="play" onClick={togglePlayback}>{playing ? 'Pausar' : position.time >= scene.duration ? 'Repetir escena' : position.time > 0 ? 'Continuar' : 'Reproducir'}</button>
          <button type="button" onClick={() => { setPlaying(false); go(position.scene); }}>Reiniciar</button>
          <label className="timeline"><span className="visually-hidden">Posición en la escena</span><input type="range" min="0" max={scene.duration} step="any" value={position.time} onChange={event => { setPlaying(false); go(position.scene,event.target.valueAsNumber); }} /></label>
          <span className="time">{timeLabel(position.time)} / {timeLabel(scene.duration)}</span>
          <label><span className="visually-hidden">Velocidad</span><select value={rate} onChange={event => setRate(Number(event.target.value))}><option value=".5">0,5×</option><option value="1">1×</option><option value="1.5">1,5×</option><option value="2">2×</option></select></label>
          <label className="continuous"><input type="checkbox" checked={continuous} onChange={event => setContinuous(event.target.checked)} /> Seguir a la siguiente escena</label>
        </div>
        <div className="steps" aria-label="Pasos de la escena">
          {scene.cues.map((step, index) => <button type="button" key={step.start} aria-current={index === cueIndex ? 'step' : undefined} onClick={() => { setPlaying(false); go(position.scene, step.start); }}>{step.title}</button>)}
        </div>
      </>}
    </section>
  );
}

/** Recibe un arreglo de escenas procedente de JSON. */
export function ScenePlayer({ scenes, appearance = {}, autoPlay = false, seamless = true, headingLevel = 1, controls = true }) {
  const result = useMemo(() => {
    try { return { scenes: compileScenes(scenes) }; }
    catch (error) { return { error: error.message }; }
  }, [scenes]);
  if (result.error) return <p role="alert">{result.error}</p>;
  const timelineKey = JSON.stringify(scenes);
  return <Player key={timelineKey} scenes={result.scenes} autoPlay={autoPlay} seamless={seamless} controls={controls !== false} appearance={appearance ?? {}} headingLevel={Number.isInteger(headingLevel) ? clamp(headingLevel, 1, 6) : 1} />;
}
