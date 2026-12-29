import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { buildServiceWorkerSource } from './src/lib/swSource';
import { STORAGE_PREFIX } from './src/config/simulatorConfig';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// ─── Utilitats del Service Worker ───

/** Prefix de les cachés i dels noms de fitxer generats per l'app. */
const CACHE_PREFIX = `${STORAGE_PREFIX}-`;

function listFiles(dir: string, base: string = dir): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...listFiles(full, base));
    } else {
      files.push(relative(base, full).replace(/\\/g, '/'));
    }
  }
  return files;
}

/**
 * tcaiSimServiceWorker(): genera `dist/sw.js` en acabar el build.
 *
 * - Calcula un hash SHA-256 truncat (12 hex) de tots els fitxers de `dist/`
 *   i el fa servir com a nom de caché (`tcai-sim-<hash>`).
 * - Precacheja tots els fitxers reals del build (assets, manifest, icones…) i
 *   `'/'` (mai `'/index.html'`, que Cloudflare redirigeix) perquè l'aplicació
 *   funcioni offline des del primer carregament.
 *   Exclou `sw.js`, els `.map`, els fitxers ocults (`.`), `wrangler.json`,
 *   `.assetsignore` i `_headers` (artefactes de Cloudflare).
 * - Estratègies: navegació SPA network-first amb fallback a '/';
 *   /assets/* cache-first; resta cache-first amb xarxa de reserva.
 * - `activate` esborra les cachés `tcai-sim-*` antigues; missatge
 *   SKIP_WAITING perquè la pàgina pugui activar la versió nova quan l'usuari
 *   ho demani.
 */
function tcaiSimServiceWorker(): Plugin {
  let outDir = '';
  return {
    name: 'tcai-sim-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!outDir || !existsSync(outDir)) return;

      const files = listFiles(outDir)
        .filter(
          (f) =>
            f !== 'sw.js' &&
            !f.endsWith('.map') &&
            f !== 'wrangler.json' &&
            f !== '.assetsignore' &&
            f !== '_headers' &&
            !f.split('/').some((part) => part.startsWith('.'))
        )
        .sort();

      const hash = createHash('sha256');
      for (const f of files) {
        hash.update(f);
        hash.update(readFileSync(join(outDir, f)));
      }
      const version = hash.digest('hex').slice(0, 12);
      // Cloudflare redirigeix /index.html → /: es precacheja '/' i mai '/index.html'.
      const precache = files
        .filter((f) => f !== 'index.html')
        .map((f) => `/${f}`)
        .concat(['/']);

      const sw = buildServiceWorkerSource({
        cachePrefix: CACHE_PREFIX,
        version,
        precache,
      });

      writeFileSync(join(outDir, 'sw.js'), sw);
      console.log(
        `[tcai-sim-sw] dist/sw.js generat · versió ${version} · ${precache.length} fitxers precachejats`
      );
    },
  };
}

// ─── Chunks: separa les llibreries grans per evitar un bundle monòlit ───

function manualChunks(id: string): string | undefined {
  const modul = id.match(/\/src\/modules\/([a-z-]+)\//);
  if (modul) return `app-${modul[1]}`;
  if (!id.includes('node_modules')) return undefined;
  if (id.includes('dexie')) return 'vendor-db';
  if (id.includes('zod')) return 'vendor-zod';
  if (
    id.includes('recharts') ||
    id.includes('d3-') ||
    id.includes('internmap') ||
    id.includes('decimal.js') ||
    id.includes('victory-vendor')
  ) {
    return 'vendor-charts';
  }
  if (id.includes('lucide-react')) return 'vendor-ui';
  if (id.includes('react') || id.includes('scheduler') || id.includes('zustand')) return 'vendor-react';
  return undefined;
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), tcaiSimServiceWorker()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks,
      },
    },
  },
});
