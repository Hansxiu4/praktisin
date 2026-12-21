/* Server statis kecil untuk folder hasil ekspor (out/) atau folder lain.
   Pemakaian: node scripts/serve.mjs [folder] [port]. Tanpa dependensi. */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] || 'out');
const port = +(process.argv[3] || process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
};
const file = (p) => { try { return statSync(p).isFile() ? p : null; } catch { return null; } };

createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  const safe = normalize(url).replace(/^(\.\.[/\\])+/, '');
  let p = join(root, safe);
  if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
  let status = 200;
  let f = file(p) || file(join(p, 'index.html')) || file(p + '.html');
  if (!f && !url.endsWith('/') && file(join(p, 'index.html'))) { res.writeHead(308, { location: url + '/' }).end(); return; }
  if (!f) { f = file(join(root, '404.html')); status = 404; }
  if (!f) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(status, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  createReadStream(f).pipe(res);
}).listen(port, () => console.log(`Melayani ${root} di http://localhost:${port}`));
