import React from 'react';
import { icons } from '../icons.js';
import { createNode, createTable, newId } from './document.js';

export function Field({ label, children }) {
  return <label className="editor-field"><span>{label}</span>{children}</label>;
}

function Text({ label, value, onChange, multiline = false }) {
  const Control = multiline ? 'textarea' : 'input';
  return <Field label={label}><Control value={value ?? ''} rows={multiline ? 3 : undefined}
    onChange={event => onChange(event.target.value)} /></Field>;
}

function NumberField({ label, value, onChange, min, max, step = 1 }) {
  return <Field label={label}><input type="number" value={value} min={min} max={max} step={step}
    onChange={event => {
      const number = event.target.valueAsNumber;
      if (Number.isFinite(number) && number >= min && number <= max) onChange(number);
    }} /></Field>;
}

export function Check({ label, checked, onChange, disabled }) {
  return <label className="editor-check"><input type="checkbox" checked={checked} disabled={disabled}
    onChange={event => onChange(event.target.checked)} />{label}</label>;
}

const nodeOptions = nodes => nodes.map(node => <option key={node.id} value={node.id}>{node.label || node.id}</option>);

export function SceneFields({ scene, editScene, data, edit }) {
  return <>
    <Text label="Título de la escena" value={scene.title} onChange={title => editScene(item => { item.title = title; })} />
    <Text label="Objetivo" value={scene.objective} multiline onChange={objective => editScene(item => { item.objective = objective; })} />
    <fieldset>
      <legend>Reproductor en Quarto</legend>
      <Check label="Mostrar controles" checked={data.controls !== false} onChange={controls => edit(draft => { draft.controls = controls; })} />
      <Check label="Mostrar leyendas" checked={data.caption !== false} onChange={caption => edit(draft => { draft.caption = caption; })} />
      <Check label="Modo compacto" checked={data.compact === true} onChange={compact => edit(draft => { draft.compact = compact; })} />
      <Check label="Empezar automáticamente" checked={data.controls === false || data.autoPlay === true}
        disabled={data.controls === false} onChange={autoPlay => edit(draft => { draft.autoPlay = autoPlay; })} />
    </fieldset>
  </>;
}

export function NodeFields({ scene, index, select, editScene }) {
  const item = scene.nodes[index];
  const inUse = scene.nodes.length < 2 || scene.table?.anchor === item.id || scene.cues.some(cue =>
    [cue.from, cue.to, cue.focus].includes(item.id) || cue.actions?.some(action => action.node === item.id));
  const set = field => value => editScene(draft => { draft.nodes[index][field] = value; });
  return <>
    <div className="editor-inline">
      <Field label="Nodo"><select value={index} onChange={event => select(Number(event.target.value))}>
        {scene.nodes.map((node, i) => <option key={node.id} value={i}>{node.label || node.id}</option>)}
      </select></Field>
      <button type="button" onClick={() => {
        editScene(draft => draft.nodes.push(createNode(draft.nodes, draft.table)));
        select(scene.nodes.length);
      }}>Añadir nodo</button>
    </div>
    <Text label="Nombre del nodo" value={item.label} onChange={set('label')} />
    <Text label="Detalle del nodo" value={item.detail} onChange={set('detail')} />
    <div className="editor-pair">
      <Field label="Forma"><select value={item.shape ?? 'card'} onChange={event => set('shape')(event.target.value)}>
        <option value="card">Tarjeta</option><option value="icon">Círculo</option><option value="database">Cilindro</option>
      </select></Field>
      <Field label="Icono"><select value={item.icon ?? ''} onChange={event => set('icon')(event.target.value)}>
        <option value="">Predeterminado</option>
        {Object.keys(icons).sort().map(icon => <option key={icon}>{icon}</option>)}
      </select></Field>
    </div>
    <div className="editor-pair">
      <NumberField label="Posición X" value={item.x} min={0} max={900} onChange={set('x')} />
      <NumberField label="Posición Y" value={item.y} min={0} max={360} onChange={set('y')} />
    </div>
    <Text label="Color CSS" value={item.color} onChange={color => editScene(draft => {
      if (color.trim()) draft.nodes[index].color = color;
      else delete draft.nodes[index].color;
    })} />
    <button type="button" disabled={inUse} onClick={() => {
      editScene(draft => draft.nodes.splice(index, 1));
      select(Math.max(0, index - 1));
    }}>Quitar nodo</button>
    {inUse && <p className="editor-help">Conserva al menos un nodo y cambia las referencias de los pasos o la tabla antes de quitarlo.</p>}
  </>;
}

export function CueFields({ scene, index, select, editScene }) {
  const cue = scene.cues[index];
  const [first, second] = scene.nodes;
  const isFocus = cue.focus != null;
  const set = field => value => editScene(draft => { draft.cues[index][field] = value; });
  const setTransition = field => value => editScene(draft => {
    const step = draft.cues[index];
    step.transition = { ...step.transition, [field]: value };
  });
  const setEndpoint = field => value => editScene(draft => {
    const step = draft.cues[index];
    for (const action of step.actions ?? []) if (action.node === step[field]) action.node = value;
    step[field] = value;
  });
  const move = offset => {
    editScene(draft => {
      const [step] = draft.cues.splice(index, 1);
      draft.cues.splice(index + offset, 0, step);
    });
    select(index + offset);
  };

  return <>
    <div className="editor-inline">
      <Field label="Paso"><select value={index} onChange={event => select(Number(event.target.value))}>
        {scene.cues.map((step, i) => <option key={i} value={i}>{i + 1}. {step.concept || step.title || 'Sin título'}</option>)}
      </select></Field>
      <button type="button" onClick={() => {
        editScene(draft => draft.cues.push({ title: 'Nuevo paso', duration: 3, focus: first.id }));
        select(scene.cues.length);
      }}>Añadir paso</button>
    </div>
    <div className="editor-actions">
      <button type="button" disabled={index === 0} onClick={() => move(-1)}>Subir paso</button>
      <button type="button" disabled={index === scene.cues.length - 1} onClick={() => move(1)}>Bajar paso</button>
      <button type="button" disabled={scene.cues.length === 1} onClick={() => {
        editScene(draft => draft.cues.splice(index, 1));
        select(Math.max(0, index - 1));
      }}>Quitar paso</button>
    </div>
    <Text label="Concepto en la línea temporal" value={cue.concept} onChange={value => editScene(draft => {
      if (value) draft.cues[index].concept = value;
      else delete draft.cues[index].concept;
    })} />
    <Text label="Título del paso" value={cue.title} onChange={set('title')} />
    <Text label="Leyenda del paso" value={cue.caption} multiline onChange={set('caption')} />
    <div className="editor-pair">
      <Field label="Tipo de paso"><select value={isFocus ? 'focus' : 'send'} onChange={event => editScene(draft => {
        const step = draft.cues[index];
        if (event.target.value === 'focus') {
          step.focus = step.to;
          delete step.from;
          delete step.to;
        } else {
          step.from = step.focus;
          step.to = draft.nodes.find(node => node.id !== step.from).id;
          delete step.focus;
        }
      })}>
        <option value="focus">Destacar un nodo</option>
        <option value="send" disabled={!second}>Enviar un paquete</option>
      </select></Field>
      <NumberField label="Duración (s)" value={cue.duration} min={.01} max={3600} step=".1" onChange={set('duration')} />
    </div>
    {isFocus ? <Field label="Nodo destacado"><select value={cue.focus} onChange={event => setEndpoint('focus')(event.target.value)}>
      {nodeOptions(scene.nodes)}
    </select></Field> : <>
      <div className="editor-pair">
        <Field label="Origen"><select value={cue.from} onChange={event => setEndpoint('from')(event.target.value)}>
          {nodeOptions(scene.nodes.filter(node => node.id !== cue.to))}
        </select></Field>
        <Field label="Destino"><select value={cue.to} onChange={event => setEndpoint('to')(event.target.value)}>
          {nodeOptions(scene.nodes.filter(node => node.id !== cue.from))}
        </select></Field>
      </div>
      <button type="button" onClick={() => editScene(draft => {
        const step = draft.cues[index];
        const { from, to } = step;
        step.from = to;
        step.to = from;
        for (const action of step.actions ?? []) {
          if (action.node === from) action.node = to;
          else if (action.node === to) action.node = from;
        }
      })}>Invertir trayecto</button>
      <Text label="Texto del paquete" value={cue.packet} onChange={set('packet')} />
      <NumberField label="Curvatura de la ruta" value={cue.bend ?? 0} min={-900} max={900} onChange={set('bend')} />
      <details className="edit-motion">
        <summary>Ritmo del envío</summary>
        <div className="editor-pair">
          <NumberField label="Anticipación (s)" value={cue.transition?.lead ?? .24} min={0} max={cue.duration} step=".01" onChange={setTransition('lead')} />
          <NumberField label="Espera al llegar (s)" value={cue.transition?.hold ?? .66} min={0} max={cue.duration} step=".01" onChange={setTransition('hold')} />
        </div>
        <Field label="Velocidad del movimiento"><select value={cue.transition?.easing ?? 'smooth'} onChange={event => setTransition('easing')(event.target.value)}>
          <option value="smooth">Suave</option><option value="linear">Constante</option><option value="out">Desacelera al llegar</option>
        </select></Field>
      </details>
    </>}
    {scene.table && <Field label="Fila destacada"><select value={cue.tableRow ?? ''} onChange={event => editScene(draft => {
      const step = draft.cues[index];
      if (event.target.value) step.tableRow = event.target.value;
      else delete step.tableRow;
    })}>
      <option value="">Mantener la fila anterior</option>
      {scene.table.rows.map(row => <option key={row.id} value={row.id}>{row.cells[0] || row.id}</option>)}
    </select></Field>}
  </>;
}

export function TableFields({ scene, editScene }) {
  const table = scene.table;
  if (!table) return <button type="button" onClick={() => editScene(draft => { draft.table = createTable(); })}>Insertar tabla en el lienzo</button>;
  const { x = 275, y = 190, width = 350, height = 150 } = table;
  const linked = new Set(scene.cues.map(step => step.tableRow));
  const missing = table.rows.filter(row => !linked.has(row.id));
  const change = callback => editScene(draft => callback(draft.table));
  const set = field => value => change(item => { item[field] = value; });
  return <>
    <Text label="Título de la tabla" value={table.title} onChange={set('title')} />
    <div className="editor-pair">
      <NumberField label="Posición X de la tabla" value={x} min={0} max={900 - width} onChange={set('x')} />
      <NumberField label="Posición Y de la tabla" value={y} min={0} max={360 - height} onChange={set('y')} />
      <NumberField label="Ancho de la tabla" value={width} min={1} max={900 - x} onChange={set('width')} />
      <NumberField label="Alto de la tabla" value={height} min={1} max={360 - y} onChange={set('height')} />
    </div>
    <Field label="Nodo asociado"><select value={table.anchor ?? ''} onChange={event => change(item => {
      if (event.target.value) item.anchor = event.target.value;
      else delete item.anchor;
    })}>
      <option value="">Sin nodo asociado</option>{nodeOptions(scene.nodes)}
    </select></Field>
    <Check label="Mostrar filas a medida que avanzan los pasos" checked={table.progressive === true} onChange={set('progressive')} />
    {table.progressive && missing.length > 0 && <p className="editor-help" role="status">
      Vincula estas filas en Pasos para que aparezcan durante la reproducción → {missing.map(row => row.cells[0] || row.id).join(', ')}.
    </p>}
    <fieldset>
      <legend>Columnas</legend>
      {table.columns.map((column, index) => <div className="editor-inline" key={index}>
        <Text label={`Columna ${index + 1}`} value={column} onChange={value => change(item => { item.columns[index] = value; })} />
        <button type="button" disabled={table.columns.length === 1} onClick={() => change(item => {
          item.columns.splice(index, 1);
          for (const row of item.rows) row.cells.splice(index, 1);
        })}>Quitar</button>
      </div>)}
      <button type="button" onClick={() => change(item => {
        item.columns.push(`Columna ${item.columns.length + 1}`);
        for (const row of item.rows) row.cells.push('');
      })}>Añadir columna</button>
    </fieldset>
    {table.rows.map((row, index) => <fieldset key={row.id}>
      <legend>Fila {index + 1}</legend>
      {row.cells.map((cell, column) => <Text key={column} label={table.columns[column] || `Columna ${column + 1}`} value={cell}
        onChange={value => change(item => { item.rows[index].cells[column] = value; })} />)}
      <button type="button" disabled={table.rows.length === 1} onClick={() => editScene(draft => {
        draft.table.rows.splice(index, 1);
        for (const step of draft.cues) if (step.tableRow === row.id) delete step.tableRow;
      })}>Quitar fila</button>
    </fieldset>)}
    <div className="editor-actions">
      <button type="button" onClick={() => change(item => item.rows.push({
        id: newId(item.rows, 'fila'), cells: item.columns.map(() => ''),
      }))}>Añadir fila</button>
      <button type="button" onClick={() => editScene(draft => {
        delete draft.table;
        for (const step of draft.cues) delete step.tableRow;
      })}>Quitar tabla</button>
    </div>
  </>;
}
