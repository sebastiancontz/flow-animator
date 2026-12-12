import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const quarto = new URL('../../quarto/', import.meta.url);
const publicDirectory = new URL('../public/', import.meta.url);
execFileSync('quarto', ['render', 'clase-flow-animator.qmd', '--to', 'html'], {
  cwd: fileURLToPath(quarto),
  stdio: 'inherit',
});
await mkdir(publicDirectory, { recursive: true });
const html = await readFile(new URL('clase-flow-animator.html', quarto), 'utf8');
const preview = html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (tag, css) => css.includes('.bi-123::before') ? '' : tag);
await writeFile(new URL('quarto-preview.html', publicDirectory), preview);
