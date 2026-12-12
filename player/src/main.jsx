const root = document.querySelector('[data-flow-animator]');
const params = new URLSearchParams(location.search);
if (params.has('editor') || (import.meta.env.VITE_EDITOR_DEFAULT === 'true' && !params.has('demo'))) {
  const { mountEditor } = await import('./editor/Editor.jsx');
  mountEditor(root);
} else {
  const [{ mountPlayer }, { default: example }] = await Promise.all([
    import('./mount.jsx'), import('./escenas.json'),
  ]);
  const link = document.createElement('a');
  link.href = '?editor';
  link.textContent = 'Abrir editor';
  link.className = 'demo-editor-link';
  root.before(link);
  mountPlayer(root, example);
}
