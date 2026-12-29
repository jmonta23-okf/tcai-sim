/**
 * serviceWorker.test.ts — el SW generat ha de precachejar '/' i mai '/index.html'.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildServiceWorkerSource } from '../swSource';

describe('buildServiceWorkerSource', () => {
  const source = buildServiceWorkerSource({
    cachePrefix: 'sanitat-sim-',
    version: 'abc123def456',
    precache: ['/assets/index.js', '/manifest.json', '/'],
  });

  it("precacheja '/' i no '/index.html'", () => {
    expect(source).toContain('"/"');
    expect(source).not.toContain('/index.html');
  });

  it('la navegació offline fa servir caches.match("/") i refà les respostes redirigides', () => {
    expect(source).toContain("caches.match('/')");
    expect(source).toContain('hit.redirected');
    expect(source).toContain('new Response(hit.body');
  });

  it('esborra les cachés antigues del prefix i accepta SKIP_WAITING', () => {
    expect(source).toContain("k.startsWith('sanitat-sim-')");
    expect(source).toContain('SKIP_WAITING');
  });

  it("si dist/sw.js existeix, també compleix '/' i no '/index.html'", () => {
    const swPath = resolve(process.cwd(), 'dist', 'sw.js');
    if (!existsSync(swPath)) return; // abans del build: es valida el generador
    const built = readFileSync(swPath, 'utf8');
    expect(built).not.toContain('/index.html');
    expect(built).toContain('"/"');
  });
});
