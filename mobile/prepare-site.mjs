// Copies the site's pages, scripts, styles, data and pictures into mobile/www, which the Android app is built from.
// Like the desktop app, the Android app keeps this copy: it never loads the website, so every page opens without a
// connection and its Tracker records are its own. The service worker and the web-app manifest stay out: the app
// doesn't need them (the pages are already inside it).
import { cpSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'www');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of readdirSync(root)) if (f.endsWith('.html') || f === 'version.json') cpSync(join(root, f), join(out, f));
for (const d of ['css', 'js', 'data', 'icons', 'img']) cpSync(join(root, d), join(out, d), { recursive: true });
console.log('Site copied to', out);
