#!/usr/bin/env node
/**
 * serve-dist.mjs — servidor estàtic mínim per als tests E2E.
 *
 * Serveix `dist/` i SIMULA la redirecció de Cloudflare Pages/Workers:
 *   GET /index.html → 308 Location: /
 * Així el test comprova que el Service Worker (que precacheja '/' i no
 * '/index.html') funciona offline sense ERR_FAILED.
 */

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = resolve(fileURLToPath(new URL('../dist/', import.meta.url)));
const PORT = Number(process.env.PORT ?? 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

function sendFile(res, filePath) {
  const body = readFileSync(filePath);
  res.writeHead(200, {
    'content-type': MIME[extname(filePath)] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  });
  res.end(body);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  if (url.pathname === '/index.html') {
    res.writeHead(308, { location: '/' });
    res.end();
    return;
  }
  let pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  let filePath = join(DIST, pathname);
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    if (pathname.startsWith('/assets/')) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    filePath = join(DIST, 'index.html');
  }
  if (!existsSync(filePath)) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('dist/ no existeix: executa npm run build abans dels tests E2E.');
    return;
  }
  sendFile(res, filePath);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[serve-dist] http://127.0.0.1:${PORT} (308 /index.html -> /)`);
});
