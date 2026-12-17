// Local preview: serves README.md as GitHub would lay it out, in light and
// dark side by side at the README's width.
// Usage: node profile/preview.mjs   (then open http://localhost:4173)
//        PORT=5000 node profile/preview.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/common.mjs';

const PORT = Number(process.env.PORT) || 4173;
// Content width of a profile README on github.com at desktop size: 1280px
// container - 2x32 padding - 296 sidebar - 24 gutter - 2x1 border - 2x24 padding.
// Try other widths with ?w=600 (e.g. a narrow window or tablet).
const README_WIDTH = 846;

const TYPES = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.md': 'text/plain; charset=utf-8' };

// Swap each <picture> for the plain <img> GitHub would show in that mode.
function forMode(html, mode) {
  return html.replace(/<picture><source media="\(prefers-color-scheme: dark\)" srcset="([^"]+)"><img src="([^"]+)"([^>]*)><\/picture>/g, (_, dark, light, rest) => `<img src="/${mode === 'dark' ? dark : light}"${rest}>`);
}

function page(query) {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const only = query.get('mode');
  const width = Number(query.get('w')) || README_WIDTH;
  const modes = only === 'light' || only === 'dark' ? [only] : ['light', 'dark'];
  const col = (mode) => `
  <section class="${mode}">
    <h2>${mode === 'light' ? 'Light' : 'Dark'} <small>${width}px</small></h2>
    <article class="readme">${forMode(readme, mode)}</article>
  </section>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; background: #f6f8fa; }
  header { padding: 12px 24px; color: #59636e; }
  header a { color: inherit; }
  main { display: flex; flex-wrap: wrap; gap: 24px; padding: 0 24px 48px; justify-content: center; }
  section { border-radius: 6px; padding: 16px 24px 24px; border: 1px solid; }
  section.light { background: #ffffff; color: #1f2328; border-color: #d1d9e0; }
  section.dark { background: #0d1117; color: #f0f6fc; border-color: #3d444d; }
  h2 { font-size: 14px; margin: 0 0 12px; font-weight: 600; }
  h2 small { font-weight: 400; opacity: .6; }
  .readme { width: ${width}px; }
  .readme p { margin: 0 0 16px; }
  .readme img { max-width: 100%; vertical-align: middle; }
  .readme a { text-decoration: none; }
</style>
</head>
<body>
<header>README.md at GitHub's width. Light: <a href="?mode=light">only</a> · Dark: <a href="?mode=dark">only</a> · <a href="?">both</a> · Re-run <code>node profile/render.mjs</code> and reload to see changes.</header>
<main>${modes.map(col).join('')}
</main>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(page(url.searchParams));
  }
  // Static files from the repository, never outside it.
  const file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!file.startsWith(ROOT + path.sep) || !type || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => console.log(`preview: http://localhost:${PORT}/`));
