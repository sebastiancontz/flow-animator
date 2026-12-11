import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const extension = new URL('../../quarto/_extensions/flow-animator/', import.meta.url);
const licenses = await Promise.all(['lucide-react', 'react', 'react-dom'].map(
  async name => name + '\n' + await readFile(new URL('node_modules/' + name + '/LICENSE', root), 'utf8'),
));
const notices = licenses.join('\n\n');
const widget = await readFile(new URL('dist/widget/flow-animator.js', root), 'utf8');
await Promise.all([
  writeFile(new URL('THIRD-PARTY.txt', extension), notices),
  writeFile(new URL('flow-animator.js', extension), '/*!\n' + notices.replace(/\*\//g, '* /') + '\n*/\n' + widget),
  copyFile(fileURLToPath(new URL('dist/widget/flow-animator.css', root)), fileURLToPath(new URL('flow-animator.css', extension))),
]);
