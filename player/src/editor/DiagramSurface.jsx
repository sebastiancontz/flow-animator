import React, { useRef } from 'react';

export const shapeTransfer = 'application/x-flow-animator-shape';

export function DiagramSurface({ children, className, scenes, onCanvasEdit, onInsert }) {
  const drag = useRef(null);

  function grab(event) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    const element = event.target.closest('[data-node-id], [data-scene-table]');
    const svg = element?.ownerSVGElement;
    const matrix = svg?.getScreenCTM();
    if (!matrix) return;
    const scene = scenes.find(item => item.id === svg.dataset.sceneId);
    const nodeId = element.dataset.nodeId;
    const item = nodeId ? scene?.nodes.find(node => node.id === nodeId) : scene?.table;
    if (!item) return;
    const inverse = matrix.inverse();
    const origin = pointInCanvas(event, inverse);
    drag.current = {
      pointer: event.pointerId, element, inverse, origin, sceneId: scene.id, nodeId,
      x: item.x ?? 275, y: item.y ?? 190,
      maxX: nodeId ? 900 : 900 - (item.width ?? 350),
      maxY: nodeId ? 360 : 360 - (item.height ?? 150),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    element.classList.add('placing');
    event.preventDefault();
  }

  function move(event) {
    const active = drag.current;
    if (!active || event.pointerId !== active.pointer) return;
    const { x, y } = movedPosition(event, active);
    active.element.style.translate = `${x - active.x}px ${y - active.y}px`;
  }

  function finish(event) {
    const active = drag.current;
    if (!active || event.pointerId !== active.pointer) return;
    active.element.style.removeProperty('translate');
    active.element.classList.remove('placing');
    drag.current = null;
    if (event.type === 'pointerup') {
      const position = movedPosition(event, active);
      onCanvasEdit(active.sceneId, active.nodeId, position.x === active.x && position.y === active.y ? null : position);
    }
  }

  function drop(event) {
    const kind = event.dataTransfer.getData(shapeTransfer);
    const svg = event.target.closest('.stage-svg');
    const matrix = svg?.getScreenCTM();
    if (!kind || !matrix) return;
    event.preventDefault();
    const { x, y } = pointInCanvas(event, matrix.inverse());
    onInsert(kind, { x, y });
  }

  return (
    <div className={className} onPointerDown={grab} onPointerMove={move} onPointerUp={finish}
      onPointerCancel={finish} onLostPointerCapture={finish}
      onDragOver={onInsert && (event => {
        if (event.dataTransfer.types.includes(shapeTransfer) && event.target.closest('.stage-svg')) {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }
      })} onDrop={onInsert && drop}>
      {children}
    </div>
  );
}

function pointInCanvas(event, inverse) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
}

function movedPosition(event, { inverse, origin, x, y, maxX, maxY }) {
  const point = pointInCanvas(event, inverse);
  const bounded = (value, delta, max) => Math.abs(delta) < 1 ? value : Math.min(max, Math.max(0, Math.round(value + delta)));
  return { x: bounded(x, point.x - origin.x, maxX), y: bounded(y, point.y - origin.y, maxY) };
}
