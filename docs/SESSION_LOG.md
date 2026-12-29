# SESSION_LOG — TCAI-SIM · Hospital / Residència Blanxart

## Sessió 1 · 2026-12-28 · Creació de TCAI-SIM v1.0.0

**Objectiu:** construir el simulador TCAI-SIM a partir de la plantilla `sanitat-sim-template`
(sense modificar-la), amb 6 estacions interactives, Línies Vermelles, odontograma FDI i
terminologia LOGSE pura.

### Què s’ha creat

- **Configuració** (`src/config/simulatorConfig.ts`): identitat TCAI-SIM, marc legal LOGSE
  (Decret 203/1997, DOGC 2464, RD 546/1995, RD 558/1995, Decret 27/1999, DOGC 2828, Llei 41/2002,
  LOPS 44/2003, Decret 150/2017, RIA art. 50), 6 estacions, 24 termes de glossari i 16 referències.
- **Estació 1 · Residus** (`waste.ts`): 14 residus reals, Grups I–IV; LV per punxant/citotòxic al I/II.
- **Estació 2 · Mans, EPIs i aïllaments** (`ppeIsolation.ts`): 5 moments OMS (8 afirmacions),
  seqüències de col·locació i retirada, 4 aïllaments; LV si mascareta abans dels guants.
- **Estació 3 · Constants, O₂ i balanç** (`vitalsBalance.ts`): 3 casos ficticis (MPOC, postoperat,
  febre/deshidratació); inflat TA +20–30 mmHg; MPOC 88–92 %; hidratant hidrosoluble; balanç exacte
  en mL i mL/h; LV per SatO₂ > 95 % en MPOC o vaselina amb O₂.
- **Estació 4 · Esterilització** (`sterilization.ts`): 12 instruments Spaulding, cadena de 6 passos,
  controls físic/químic/biològic.
- **Estació 5 · Odontograma FDI** (`odontogram.ts`): 32 peces adult + 20 temporals, 5 superfícies,
  8 estats, 3 dictats; SVG interactiu.
- **Estació 6 · Trap Cases** (`trapCases.ts`): 12 casos nous amb temporitzador, 3 opcions, feedback,
  referències i 4 Línies Vermelles (zero Tipp-Ex, via oral, `LV-T4`, `LV2`).
- **Avaluació**: logs reals a Dexie, 6 insígnies (`badges.ts`), `StudentDebrief`, `TeacherDashboard`
  amb zod, dedupe, Recharts, mapa àlies↔NIA i CSV agregat.
- **RGPD / OIA**: Pànic RGPD en 2 passos, exportació pseudonimitzada, reflexió, `LicenseFooter` amb
  OIA-07, `NOTICE.md` amb OIA-04/OIA-05/OIA-07.
- **Tests**: 12 fitxers (129 tests), incloent els 7 exigits (waste, ppeIsolation, vitalsBalance,
  sterilization, odontogram, trapCases, normativeIntegrity) + base.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 12 fitxers / 129 tests en verd.
- `npm run build` → `dist/` < 2 MB, `dist/sw.js` generat pel plugin `tcaiSimServiceWorker()`.

### Oberts / següents passos

- Revisió docent de les cites normatives (DOGC/BOE) abans de publicar.
- Publicar la demo a Cloudflare Workers (`wrangler.jsonc` ja té `name: tcai-sim`).
- Auditoria formal d’accessibilitat (axe/Lighthouse) pendent.

---

## Sessió 2 · 2026-12-28 · Sprint v1.1.0 — «Audita la IA», OKF v0.3, Paquet LLM i Flashcards

**Objectiu:** afegir l’estació #7 «Audita la IA», la governança real OKF v0.3
(trust/freshness), l’importador local de casos del docent i el repàs espaiat del glossari.

### Què s’ha creat

- **Estació 7 · Audita la IA** (`src/lib/aiAuditCases.ts` + `src/modules/stations/AuditAiStation.tsx`):
  8 casos nous i ficticis amb 4 afirmacions clicables (1–2 falses), 4 categories d’error
  (`seguretat`, `normativa`, `intrusisme`, `concepte`), puntuació, falsos positius, hard gate
  **Línia Vermella** si es deixa passar un error crític, `ReferenceList` oficial i nota
  transparent OIA-29 («cap IA s’executa en temps real»).
- **7a insígnia** `ai-auditor` («Auditor/a Crític/a»): ≥ 6/8 casos superats sense cap LV.
- **Governança OKF v0.3** (`src/lib/okfGovernance.ts`): `OkfProvenance` (`generated`, `verified`,
  `staleAfter`, `sources`), `trustStatus()` amb `human-reviewed` / `machine-confirmed` / `stale` /
  `unverified`, `validateProvenance()`, `auditProvenance()` i `importPendingProvenance()`.
  Aplicat als 12 Trap Cases i als 8 casos d’Audita la IA (`verified.by: process:kai-audit`,
  `staleAfter: 2027-06-30`). Cap entrada marcada com a `human:`.
- **`TrustBadge.tsx`**: xip discret amb l’estat real i la data de caducitat.
- **Fitxers OKF v0.3**: `index.md` (índex del bundle), `docs/adr/0001-zero-ia-runtime.md`,
  `0002-terminologia-logse.md`, `0003-offline-pwa-wrangler.md` i `docs/OKF_NODE_TCAI-SIM-01.md`
  (node pont per al vault `TCAI-OKF`, Crèdits coberts, MIAE v2.1).
- **MIAE v2.1** a `NOTICE.md` i `LicenseFooter`: Desenvolupament Nivell 4 (cocreació humà-IA) ·
  Ús d’alumnat Nivell 0 (sense IA).
- **Paquet LLM** (`docs/PAQUET_LLM_CASOS.md`) i **importador local** (`customCasesSchema.ts` amb
  zod + `customCasesStore.ts` en localStorage): valida JSON de Trap Cases i d’Audita la IA, força
  `process:teacher-import-pending`, apareix al panell docent («Casos personalitzats») i a les
  estacions amb el distintiu «Cas personalitzat local».
- **Flashcards** al `DocumentationModal` (Llista / Targetes, Anterior / Següent / Aleatori /
  «Encara no la sé») i **exportació Anki** `.tsv` (UTF-8 BOM, 2 columnes, `glossaryAnki.ts`).
- **Tests**: 4 fitxers nous (`aiAudit`, `okfGovernance`, `customCases`, `glossaryAnki`); total
  **16 fitxers / 175 tests**.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 16 fitxers / 175 tests en verd.
- `npm run build` → `dist/` < 2 MB, `dist/sw.js` regenerat.
- Versió **1.1.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts` i aquest registre.

### Oberts / següents passos

- Revisió docent titular dels 20 casos (12 + 8) per passar de `machine-confirmed` a
  `human-reviewed` (canviar `verified.by` a `human:<docent>`).
- Publicar la demo a Cloudflare Workers (`wrangler.jsonc` ja té `name: tcai-sim`).


---

## Sessió 4 · 2026-12-28 · Sprint v1.2.0 — propagació de la plantilla v1.2.0

**Objectiu:** portar a TCAI-SIM les millores de `sanitat-sim-template` v1.2.0 (commit `69f62fc`) sense
perdre la identitat pròpia (LOGSE, 7 estacions, 12 + 8 casos) ni tocar els casos restringits.

### Què s’ha fet

- **Offline intacte**: `panicRgpd.ts` esborra IndexedDB, `localStorage`, `sessionStorage` i les
  cachés `<prefix>-user-data*`, però **preserva la caché app-shell** del Service Worker; `PwaNotice`
  no recarrega a la primera visita (només amb controlador previ o clic «Actualitza»).
- **CSV segur i NIA**: `csvCell` neutralitza `=`, `+`, `-`, `@`, `\t`, `\r`; `buildAggregatedCsv`
  inclou **NIA** (resolta des d’`aliasToNiaMap` o `—`) i **Reintents**, i compta només intents
  avaluables.
- **Governança honesta**: `importPendingProvenance()` deixa `verified: undefined` → «⏳ Pendent de
  revisió docent»; `human-reviewed` només amb `human:<id>`; `machine-confirmed` per a comprovacions
  deterministes reals (`process:kai-audit`).
- **Circuit docent complet**: botó «He revisat aquest cas» (`reviewCustomCase`), `ClassroomPackV1`
  (Trap Cases + «Audita la IA»), botó docent «Exportar paquet d’aula (.json)» (tots o només
  revisats), càrrega i neteja del paquet per l’alumnat a les estacions 6 i 7
  (`ClassroomPackLoader`, `classroomPackStore`), amb etiqueta del paquet i `TrustBadge`.
- **Avaluació fiable**: `eventType` (`graded_attempt` / `system_event`) amb fallback per a JSON
  antics; durada mínima 1 ms (`elapsedMs`); `attemptStore` persisteix intents i Línies Vermelles per
  alumne + cas (estacions 1, 2, 3, 6 i 7): canviar de pestanya o recarregar no esborra res; reintents
  marcats `isRetry: true`; insígnies exigeixen ítems diferents i es bloquegen amb LVs sense resoldre.
- **UI neta**: zero sigles internes a les pantalles de l’alumnat (tret de `LicenseFooter`, `NOTICE.md`
  i `docs/`); nota d’«Audita la IA» en llenguatge natural.
- **Documentació**: `NOTICE.md` amb el Reglament (UE) **2026/1744** (Annex III educació ajornat al
  2/12/2027; art. 4, 5 i 50 vigents), `AGENTS.md` amb rutes privades només en un peu opcional,
  `README.md` i `docs/PAQUET_LLM_CASOS.md` amb el circuit de 3 passos.
- **Tests**: nou `classroomWorkflow.test.ts` (import → revisió → paquet → LV persistent → reintent
  50 % → insígnies per varietat → Pànic RGPD → CSV amb NIA i `=CMD`); total **17 fitxers / 187 tests**.

### Verificacions

- `npx tsc -b` → 0 errors.
- `npm run lint` → 0 errors i 0 warnings.
- `npm test` → 17 fitxers / 187 tests en verd.
- `npm run build` → OK (`dist/` < 2 MB, `dist/sw.js` regenerat).
- Versió **1.2.0** a `package.json`, `package-lock.json`, `simulatorConfig.ts` i aquest registre.


---

## Sessió · v1.3.0 — Propagació de la plantilla v1.3.2 i Playwright E2E

- **SW + icones:** `src/lib/swSource.ts` (precache `'/'`, mai `'/index.html'`, reconstrucció de respostes redirigides), test `serviceWorker.test.ts`, icones PNG 192/512 (`any` i `maskable`) generades amb `scripts/generate-icons.py`, manifest i `index.html`.
- **Privadesa:** `panicRgpd.ts` amb propagació real d'errors, Pànic d'alumne (cerca insensible a majúscules, esborra reflexió/intents/progrés d'auditoria, preserva casos/mapa/paquet/app-shell) i Pànic global només al panell docent; `PanicRgpdButton` amb `useDialogA11y` (focus trap i `Shift+Tab` des del contenidor); CSV/Anki segurs; codis estrictes; `reflectionKey` normalitzada; `TeacherDashboard` amb `sessionStorage`, `meanDurationMs(gradableLogs)`, avís de PIN, `DataSensitivityWarning` i desglossament per OT/crèdit.
- **Governança:** `isValidIsoTimestamp` estricte, `courseEndIso()` dinàmic, `validateProvenance` amb prefixos/ordre/duplicats, `declared-in-pack`, `sources` pròpies, revalidació zod a `localStorage` (`parseStoredClassroomPack`, `customCasesStore`), enllaços només http(s), progrés persistent i «← Cas anterior» a les estacions 6 i 7, pack-only per a l'alumnat.
- **AA i docs:** contrast AA, cap text < 12 px, ticks Recharts ≥ 12 px, LicenseFooter sense sigles internes, NOTICE amb RIA + Reglament (UE) 2026/1744 (totes les fites) i art. 13/32 TRLPI, Orientacions 2026 (CC BY 4.0), NIA correcte, català revisat.
- **E2E:** `@playwright/test`, `scripts/serve-dist.mjs` (308 `/index.html` → `/`), `playwright.config.ts`, `vitest.config.ts` excloent `tests/e2e`, `tests/e2e/classroom.spec.ts` (primera visita, pseudonimització, circuit complet, LV persistent, xip `declared-in-pack`, F5 docent, CSV segur, Pànic offline) i pas nou al CI.

Verificacions: `tsc -b` 0 · lint 0/0 · Vitest 19 fitxers / 207 tests · build OK (`dist/` 0,98 MB) · E2E 3/3.
