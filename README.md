# TCAI-SIM · Hospital / Residència Blanxart

> Simulador web local per al **CFGM de Cures Auxiliars d’Infermeria (TCAI)** — terminologia LOGSE (Decret 203/1997) i **7 estacions interactives** amb **Línies Vermelles** (hard gates), odontograma FDI, «Audita la IA», governança **OKF v0.3** i avaluació per evidències. **Versió v1.1.0.**

**Repositori:** <https://github.com/jmonta23-okf/tcai-sim> · **Issues:** <https://github.com/jmonta23-okf/tcai-sim/issues>

**Stack:** React 19 · Vite 8 · TypeScript ~6.0 · Tailwind CSS 4 · Dexie 4 · Zustand 5 · Zod 4 · Recharts · lucide-react · Vitest 5 · ESLint 10.
**Llicències:** codi **GNU GPL v3.0** (`LICENSE`) · continguts **CC BY-SA 4.0** (`LICENSE-CONTENT.md`).

---

## Les 7 estacions interactives (100 % 2D, offline)

| # | Estació | Què s’hi treballa | Línia Vermella (hard gate) |
|:-:|:--------|:------------------|:---------------------------|
| 1 | **Residus sanitaris** | Grups I–IV del **Decret 27/1999** (14 ítems reals) | Punxant/tallant o citotòxic al Grup I o II → estació suspesa |
| 2 | **Higiene de mans, EPIs i aïllaments** | 5 moments de l’**OMS**, col·locació/retirada d’EPI i 4 aïllaments (C. difficile, grip/COVID, TBC, SARM) | Retirar la mascareta abans que els guants contaminats |
| 3 | **Constants vitals, O₂ i balanç hídric** | 3 casos ficticis (MPOC, postoperat, febre/deshidratació): inflat TA +20–30 mmHg, SatO₂ objectiu, hidratant, balanç en mL i mL/h | Buscar SatO₂ > 95 % en MPOC (risc d’hipercàpnia, efecte Haldane) o vaselina amb O₂ |
| 4 | **Esterilització i Spaulding** | 12 instruments (Crític / Semicrític / No crític), cadena de 6 passos i controls físic, químic i biològic | — |
| 5 | **Odontograma FDI** | Odontograma SVG (32 peces adult + 20 temporals), 5 superfícies i 8 estats, 3 dictats simulats | — (nota LOPS 44/2003 i Llei 41/2002) |
| 6 | **Trap Cases** | 12 casos nous amb temporitzador, 3 opcions, feedback raonat i referències oficials | 4 casos LV: zero Tipp-Ex, hipoglucèmia/sense via oral, risc autolític (`LV-T4`), anti-infoxicació (`LV2`) |

Terminologia **LOGSE pura**: **Crèdits**, **Objectius Terminals (OT)**, **Indicadors d’Assoliment** i **Línies Vermelles (LV)**. Cap terme LOE (ni «MP», ni «RA», ni «CA»).

> **Nota transparent (OIA-29):** cap IA s’executa en temps real. Els casos d’«Audita la IA» són exemples estàtics creats per entrenar el pensament crític. Vegeu `docs/PAQUET_LLM_CASOS.md` per generar-ne de nous en JSON i importar-los al panell docent com a **casos personalitzats locals** (pendents de revisió docent).

---

## Execució ràpida

**Requisits:** Node.js `>= 20.19` (recomanat `>= 22.12 LTS`) i npm.

```bash
npm ci                 # instal·la dependències exactes del lockfile
npm run dev            # desenvolupament (http://localhost:5173)
npm run build          # build de producció (genera dist/ i dist/sw.js)
npm run preview        # serveix dist/
```

### Scripts

| Script | Què fa |
|:-------|:-------|
| `npm run dev` | Vite en desenvolupament (sense Service Worker) |
| `npm run build` | `tsc -b` + Vite + plugin `tcaiSimServiceWorker()` (genera `dist/sw.js` amb hash de versió) |
| `npm run preview` | Serveix `dist/` |
| `npm run lint` | ESLint (objectiu: 0 errors i 0 warnings) |
| `npm run lint:fix` | ESLint amb `--fix` |
| `npm test` | Vitest (waste, ppeIsolation, vitalsBalance, sterilization, odontogram, trapCases, normativeIntegrity + base) |
| `npm run test:watch` | Vitest en mode watch |

### Variables d’entorn

No hi ha `.env.example` al repo (es documenta aquí; `.env*` és al `.gitignore`).

| Variable | Per defecte | Ús |
|:---------|:------------|:---|
| `VITE_TEACHER_PIN` | `1234` (`simulatorConfig.defaultTeacherPinFallback`) | PIN del panell docent. **És un bloqueig pedagògic d’UX (client-side), no seguretat criptogràfica.** |
| `VITE_DEV_MODE` | `false` | Reservada per a desenvolupament. |

---

## Estructura

| Camí | Què hi ha |
|:-----|:----------|
| `src/config/simulatorConfig.ts` | Identitat TCAI-SIM, marc legal LOGSE, 6 estacions, glossari (24 termes) i 16 referències oficials |
| `src/lib/waste.ts` · `ppeIsolation.ts` · `vitalsBalance.ts` · `sterilization.ts` · `odontogram.ts` · `trapCases.ts` · `aiAuditCases.ts` | Motors purs de cada estació (amb hard gates) |
| `src/lib/okfGovernance.ts` · `customCasesSchema.ts` · `customCasesStore.ts` · `glossaryAnki.ts` | Governança OKF v0.3 (trust/freshness), importador local de casos (zod) i exportació Anki |
| `src/modules/stations/` | Les 7 estacions interactives (React) |
| `src/components/auth/`, `rgpd/`, `shared/` | Rol i sessió, Pànic RGPD, exportació, `StudentDebrief`, `DocumentationModal`, `ReferenceList`, `LicenseFooter` |
| `src/modules/teacher/TeacherDashboard.tsx` | Importació JSON/CSV amb zod, dedupe, KPIs, Recharts, mapa local àlies↔NIA, CSV agregat |
| `src/lib/db.ts`, `exportSchema.ts`, `evidence.ts`, `badges.ts` | Dexie v1 (`actionLogs`, `aliasToNiaMap`), schema v1 anonimitzat, evidències i 6 insígnies |
| `src/lib/__tests__/` | 16 fitxers de test (175 tests) |
| `index.md` | Índex del bundle OKF v0.3 (trust/freshness) |
| `docs/adr/` | 3 ADR: zero IA runtime, terminologia LOGSE, offline PWA/Wrangler |
| `docs/OKF_NODE_TCAI-SIM-01.md` | Node pont per al vault `TCAI-OKF` (Crèdits coberts, MIAE) |
| `docs/PAQUET_LLM_CASOS.md` | Paquet LLM per generar Trap Cases i casos «Audita la IA» en JSON |
| `docs/OKF_NODE_TEMPLATE.md` | Plantilla de node i matriu de 5 criteris |
| `NOTICE.md` | Art. 50 RIA, OIA-04/OIA-05/OIA-07, RGPD, art. 32 TRLPI |

---

## Privadesa, RGPD i IA

- Totes les dades viuen al navegador (**IndexedDB**); cap petició externa (sense Google Fonts, sense analítica).
- **Pànic RGPD en 2 passos**: esborra IndexedDB, `localStorage`, `sessionStorage` i cachés del Service Worker (cal escriure `ESBORRAR`).
- **Exportació anonimitzada per defecte** (només `studentId`), reflexió metacognitiva ≤ 1.000 caràcters i mapa local opcional **àlies ↔ NIA** (sense DNI; no s’exporta mai amb els payloads).
- **OIA-07:** declaració visible a `NOTICE.md` i al `LicenseFooter`: cap IA en temps d’execució. **OIA-04:** zero inferència emocional. **OIA-05:** zero qualificació automàtica per IA.
- **MIAE v2.1:** Desenvolupament **Nivell 4** (cocreació humà-IA) · Ús d’alumnat **Nivell 0** (sense IA).
- **OKF v0.3 (trust/freshness):** tots els casos dels Trap Cases i d’«Audita la IA» porten procedència estructurada (`verified.by: process:kai-audit`, `staleAfter: 2027-06-30`) amb un xip visible (`TrustBadge`). Cap entrada no es marca com a `human:` fins que el docent titular la revisi; els casos personalitzats queden com a `process:teacher-import-pending`.
- **Glossari:** commutador **Llista / Targetes (Flashcards)** amb `Encara no la sé` i exportació **Anki `.tsv`** (UTF-8 BOM).
- Els JSON/CSV de l’alumnat **no s’han de pujar a eines d’IA externes**.

---

## Qualitat

`npx tsc -b` (0 errors) · `npm run lint` (0 errors / 0 warnings) · `npm test` (100 % verd) · `npm run build` (`dist/` < 2 MB, `dist/sw.js` generat) · CI a `.github/workflows/ci.yml` (Node 22, `contents: read`).

`src/lib/__tests__/normativeIntegrity.test.ts` vigila la terminologia LOGSE pura, les referències obligatòries i que no hi hagi cap cas dels dossiers restringits.

**Versió:** v1.1.0 (2026-12-28) — «Audita la IA», OKF v0.3 trust/freshness, Paquet LLM de casos i Flashcards.

**Autor:** Josep Montañà Piqué
