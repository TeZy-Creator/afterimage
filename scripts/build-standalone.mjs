/**
 * Builds a single-file, double-click-runnable copy of the game from dist/.
 * The entry script and stylesheet are inlined so the resulting HTML can be
 * shared as one attachment and opened straight from disk (file://).
 *
 * Usage: npm run build:single   (runs `vite build` first, then this script)
 */
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.cwd(), 'dist');
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');

let scripts = 0;
html = html.replace(
  /<script\b[^>]*\bsrc="\.\/([^"]+)"[^>]*><\/script>/g,
  (_match, rel) => {
    const code = fs.readFileSync(path.join(dist, rel), 'utf8').replace(/<\/script/gi, '<\\/script');
    scripts++;
    return `<script type="module">\n${code}\n</script>`;
  },
);

let styles = 0;
html = html.replace(
  /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\.\/([^"]+)"[^>]*>/g,
  (_match, rel) => {
    const css = fs.readFileSync(path.join(dist, rel), 'utf8').replace(/<\/style/gi, '<\\/style');
    styles++;
    return `<style>\n${css}\n</style>`;
  },
);

if (scripts === 0 || styles === 0) {
  throw new Error(`dist/index.html is missing its entry script or stylesheet (scripts=${scripts}, styles=${styles})`);
}
if (/\.\/assets\//.test(html)) {
  throw new Error('dist/index.html still references ./assets/ after inlining');
}

const out = path.join(dist, 'afterimage.html');
fs.writeFileSync(out, html);
const size = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log(`Standalone build: ${out} (${size} kB, ${scripts} script, ${styles} stylesheet inlined)`);
