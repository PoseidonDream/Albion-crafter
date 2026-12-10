// Copies the site's pages, scripts, styles, data and pictures into desktop/site, which the app is built from.
// The app keeps this copy: it never loads the website, so it works on its own and keeps its own records.
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'site');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of readdirSync(root)) if (f.endsWith('.html') || f === 'version.json') cpSync(join(root, f), join(out, f));
for (const d of ['css', 'js', 'data', 'icons', 'img']) cpSync(join(root, d), join(out, d), { recursive: true });
console.log('Site copied to', out);
