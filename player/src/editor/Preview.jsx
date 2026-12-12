import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScenePlayer } from '../ScenePlayer.jsx';
import widgetStyles from '../player.css?inline';
import { DiagramSurface } from './DiagramSurface.jsx';

const fallback = '<!doctype html><html lang="es"><head><title>Vista previa</title></head><body><main></main></body></html>';
const referenceStyles = `
  html { color: #212529; background: white; }
  body { margin: 0; font: 17px/1.55 system-ui, sans-serif; }
  main { width: min(100% - 36px, 800px); margin: 42px auto; }
  h1 { font-size: 2.1rem; line-height: 1.2; }
`;
const placementStyles = `
  .stage-svg [data-node-id], .stage-svg [data-scene-table] { cursor: grab; touch-action: none; user-select: none; }
  .stage-svg .placing { cursor: grabbing; }
`;

function preparePreview(source) {
  const template = new DOMParser().parseFromString(source, 'text/html');
  const main = template.querySelector('main');
  const isQuarto = Boolean(main && template.querySelector('meta[name="generator"][content^="quarto"]'));
  if (source !== fallback && !isQuarto) {
    throw new Error('Selecciona un documento HTML renderizado con Quarto.');
  }
  const links = [...template.querySelectorAll('head link[rel="stylesheet"]')];
  if (links.some(link => !link.getAttribute('href')?.startsWith('data:text/css'))) {
    throw new Error('Renderiza el HTML con embed-resources: true para incluir los estilos del documento.');
  }

  const page = document.implementation.createHTMLDocument(template.title || 'Vista previa');
  page.documentElement.lang = template.documentElement.lang || 'es';
  const viewport = page.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width, initial-scale=1';
  const policy = page.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "default-src 'none'; style-src 'unsafe-inline' data:; font-src data:; img-src data:";
  page.head.append(viewport, policy);
  const styles = page.createElement('style');
  styles.textContent = (isQuarto ? '' : referenceStyles) + widgetStyles + placementStyles;
  if (isQuarto) {
    for (const element of template.querySelectorAll('head style, head link[rel="stylesheet"]')) {
      const css = element.textContent;
      if (css.trimStart().startsWith('.scene-player,.scene-player *{')) {
        page.head.append(styles);
      } else if (element.tagName === 'STYLE' && !css.includes('.bi-123::before')) {
        const stylesheet = page.createElement('style');
        stylesheet.textContent = css;
        page.head.append(stylesheet);
      }
      const href = element.getAttribute('href');
      if (href?.startsWith('data:text/css')) {
        const stylesheet = page.createElement('link');
        stylesheet.rel = 'stylesheet';
        stylesheet.href = href;
        page.head.append(stylesheet);
      }
    }
  }
  if (!styles.parentNode) page.head.prepend(styles);
  page.body.className = template.body.className;
  const container = page.createElement('div');
  const quartoContent = template.getElementById('quarto-content');
  container.id = 'quarto-content';
  container.className = quartoContent?.className ?? '';
  const content = page.createElement('main');
  content.id = main?.id || 'quarto-document-content';
  content.className = main?.className || 'content';
  const title = page.createElement('header');
  title.id = 'title-block-header';
  title.className = 'quarto-title-block default';
  const headingWrap = page.createElement('div');
  headingWrap.className = 'quarto-title';
  const heading = page.createElement('h1');
  heading.className = 'title';
  heading.textContent = isQuarto ? template.querySelector('#title-block-header h1')?.textContent || template.title : 'Flujos de datos';
  headingWrap.append(heading);
  title.append(headingWrap);
  const slot = page.createElement('div');
  slot.id = 'preview-slot';
  content.append(title, slot);
  container.append(content);
  page.body.append(container);
  return { html: '<!doctype html>' + page.documentElement.outerHTML, isQuarto };
}

export function Preview({ data, sceneIndex, cueIndex, onCanvasEdit, hidden }) {
  const [template, setTemplate] = useState(() => preparePreview(fallback));
  const [target, setTarget] = useState(null);
  const [narrow, setNarrow] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    if (custom) return;
    const request = new AbortController();
    fetch(import.meta.env.BASE_URL + 'quarto-preview.html', { signal: request.signal })
      .then(response => response.ok ? response.text() : '')
      .then(source => {
        if (source.includes('content="quarto-')) setTemplate(preparePreview(source));
      })
      .catch(() => {});
    return () => request.abort();
  }, [custom]);

  async function loadTheme(file) {
    if (!file) return;
    try {
      const preview = preparePreview(await file.text());
      setCustom(true);
      setTemplate(preview);
      setError('');
    } catch (failure) {
      setError(failure.message);
    }
  }

  return (
    <section hidden={hidden} className={expanded ? 'editor-preview expanded' : 'editor-preview'} aria-labelledby="preview-heading">
      <header className="preview-header">
        <div><h2 id="preview-heading">Vista de Quarto</h2>
          <small>{template.isQuarto ? 'Estilos de un documento renderizado' : 'Plantilla de referencia'}</small>
        </div>
        <div className="editor-actions">
          <label className="editor-button file-button">Cargar HTML de Quarto
            <input type="file" accept=".html,text/html" onChange={event => {
              loadTheme(event.currentTarget.files[0]);
              event.currentTarget.value = '';
            }} />
          </label>
          <button type="button" aria-pressed={narrow} onClick={() => setNarrow(!narrow)}>Ancho móvil</button>
          <button type="button" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Volver al editor' : 'Ampliar'}</button>
        </div>
      </header>
      {error && <p className="editor-error" role="alert">{error}</p>}
      <div className={narrow ? 'preview-viewport narrow' : 'preview-viewport'}>
        <iframe title="Vista previa de Quarto" srcDoc={template.html} sandbox="allow-same-origin"
          onLoad={event => setTarget(event.currentTarget.contentDocument?.getElementById('preview-slot') ?? null)} />
        {!hidden && target && createPortal(
          <DiagramSurface scenes={data.scenes} onCanvasEdit={onCanvasEdit}>
            <ScenePlayer {...data} headingLevel={3} initialScene={sceneIndex} initialCue={cueIndex} />
          </DiagramSurface>, target)}
      </div>
    </section>
  );
}
