import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [input = resolve(root, 'src/escenas.json'), output = resolve(root, 'flow-animator.html')] = process.argv.slice(2);
const data = JSON.parse(await readFile(input, 'utf8'));
const scenes = Array.isArray(data) ? data : data?.scenes;
if (!Array.isArray(scenes) || !scenes.length) throw new Error('El JSON debe contener escenas.');
const [script, styles, lucide, react] = await Promise.all(
  ['dist/widget/flow-animator.js', 'dist/widget/flow-animator.css', 'node_modules/lucide-react/LICENSE', 'node_modules/react/LICENSE']
    .map(path => readFile(resolve(root, path), 'utf8')),
);
const json = JSON.stringify(data).replace(/</g, '\\u003c');
const licenses = (lucide + '\n\n' + react).replace(/-->/g, '--&gt;');
const page = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flow Animator</title><style>${styles}</style></head><body>
<!-- Avisos de terceros\n${licenses}\n-->
<div data-flow-animator data-heading="1"><script type="application/json">${json}</script></div>
<script>${script.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>
`;
await writeFile(output, page);
