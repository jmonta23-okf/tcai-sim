# ADR 0003 · Offline-first: PWA, Service Worker i Wrangler

- **Estat:** acceptat
- **Data:** 2026-12-28
- **Context:** TCAI-SIM (v1.1.0)

## Context

Les aules sovint tenen xarxa intermitent i ordinadors amb permisos restringits. El simulador ha de
funcionar sense instal·lació i sense dependre de serveis externs (ni Google Fonts).

## Decisió

- **PWA** amb `manifest.json` (`lang: "ca"`, icones 192/512 `any` i `maskable`) i tipografies del
  sistema.
- **Service Worker autogenerat** al build pel plugin `tcaiSimServiceWorker()` de `vite.config.ts`:
  hash SHA-256 truncat, precache complet, navegació SPA *network-first*, `/assets/*` *cache-first*,
  `SKIP_WAITING` i neteja de cachés `tcai-sim-*`.
- **Dades 100 % locals** (IndexedDB amb Dexie); exportació anonimitzada per defecte.
- **Desplegament** a Cloudflare Workers amb assets estàtics (`wrangler.jsonc`,
  `not_found_handling: "single-page-application"`) i `_headers` amb `no-cache` per a `/sw.js` i
  `/index.html`.
- Cap petició externa en temps d’execució; cap `fonts.googleapis.com`.

## Conseqüències

- Funciona offline des del primer carregament.
- El desplegament és `npm run build` + `npx wrangler deploy`.
- Els canvis de codi no han d’introduir cap CDN ni cap petició a tercers.
