# AGENTS.md — TCAI-SIM · Hospital / Residència Blanxart

Instruccions compactes per a qualsevol agent (humà o IA) que treballi en aquest repositori.

## Entorn

- **Requisit del projecte:** Node `>= 20.19` (recomanat `>= 22.12 LTS`).
- **Repositori:** el clon de `jmonta23-okf/tcai-sim` (no fer `git init` dins d’un vault: el repo propi és aquest).
- **Variables:** `VITE_TEACHER_PIN` (PIN del panell docent; per defecte `1234`; bloqueig d’UX, no seguretat) i `VITE_DEV_MODE` (`false`). **No cal fitxer `.env.example`** i `.env*` és al `.gitignore`.

## Comandes

```bash
npm ci
npx tsc -b          # 0 errors obligatori
npm run lint        # 0 errors i 0 warnings obligatori (sense eslint-disable, sense `as any` nous)
npm test            # Vitest: ha de quedar 100 % verd
npm run build       # dist/ + dist/sw.js autogenerat per tcaiSimServiceWorker()
npm run preview     # serveix dist/
```

## Definition of Done (DoD)

Una tasca està feta quan:

1. `npx tsc -b` → **0 errors**.
2. `npm run lint` → **0 errors i 0 warnings** (sense `eslint-disable` ni `any` implícits).
3. `npm test` → **100 % verd** (afegeix tests si canvies lògica pura).
4. `npm run build` → OK i `dist/` < 2 MB, amb `dist/sw.js` generat.
5. **Documentació alineada amb el codi real** (xifres, cites normatives, funcionalitats).
6. Català normatiu a la UI i als docs.

## Regles de contingut (obligatòries)

- **Terminologia LOGSE pura** (Decret 203/1997): **Crèdits**, **Objectius Terminals (OT)**, **Indicadors d’Assoliment**, **Línies Vermelles (LV)**. **Prohibit** usar terminologia LOE (MP, RA, CA) als textos del cicle.
- **Idioma v1.0:** 100 % català normatiu. No afegir traduccions parcials falses a ES/EN.
- **Confidencialitat:** els casos dels dossiers restringits de `TCAI-OKF` (visibilitat restringida / arxivats per a examen) **no s’han de llegir, copiar ni citar**. Tots els pacients i casos han de ser 100 % nous i ficticis.
- **Zero IA en temps d’execució**; **OIA-04** (zero inferència emocional), **OIA-05** (zero qualificació automàtica per IA), **OIA-07** (declaració visible a `NOTICE.md` i `LicenseFooter`).
- Les dades d’alumnes reals **no es pugen a eines d’IA externes** (`[OIA-29]`); els JSON del panell docent es processen localment.
- **MIAE v2.1:** desenvolupament Nivell 4 (cocreació humà-IA) · ús d’alumnat Nivell 0 (sense IA).
- **OKF v0.3 (trust/freshness):** cada Trap Case i cada cas d’«Audita la IA» porta `OkfProvenance` amb `verified.by: process:kai-audit` i `staleAfter: 2027-06-30`. **Mai** no s’ha de marcar cap entrada com a `human:` sense revisió real del docent titular. Els casos importats queden com a `process:teacher-import-pending` (vegeu `docs/PAQUET_LLM_CASOS.md`).

## Regla anti-al·lucinació (obligatòria)

- Cap agent no pot afirmar, citar ni proposar una **cita normativa, un article de llei, un codi o una recomanació clínica** sense **validar-lo abans** contra la font oficial (DOGC, BOE, EUR-Lex, OMS, ERC).
- Tota auditoria normativa ha de deixar rastre de la font oficial consultada (URL, data i article) i, si no s’ha pogut validar, marcar la proposta com a **pendent**.
- Els textos del glossari i de les referències s’han de contrastar amb les fonts oficials abans de fusionar.

## Política human-in-the-loop

- `[OIA-08]` — Tota decisió pedagògica o avaluativa (estacions, casos, insígnies, textos docents) requereix **revisió humana** de Josep Montañà Piqué abans de fusionar.
- `[OIA-10]` — L’agent pot escriure codi i proposar canvis, però **no valida normativa pel seu compte**.
- `[OIA-29]` — Les dades d’alumnes reals no es pugen a eines d’IA externes.
- `[OIA-09]` — Preferència offline-first: res que no sigui imprescindible no ha de dependre de la xarxa.

## Regles d’or del codi

- **No** `as any`, `@ts-ignore` ni `eslint-disable`. Si cal un tipus, es defineix.
- Mai `window.confirm` per a accions destructives: diàleg accessible amb confirmació explícita (vegeu `PanicRgpdButton`).
- Les **Línies Vermelles** són hard gates: s’han de provar sempre amb tests (vegeu `waste.test.ts`, `ppeIsolation.test.ts`, `vitalsBalance.test.ts`, `trapCases.test.ts`).
- L’exportació és `ExportPayloadV1Schema` (zod) amb **anonimització per defecte**.
- Els motors d’estació (`src/lib/*.ts`) són **purs** (sense React ni IndexedDB) perquè es puguin testar.
- El Service Worker no és un fitxer manual: el genera `tcaiSimServiceWorker()` a `vite.config.ts` en `closeBundle` (prefix de caché `tcai-sim-`).
- Tipografies del sistema (sense Google Fonts), manifest amb icones `any` i `maskable`, cap petició externa.
- `normativeIntegrity.test.ts` ha de continuar vigilant la terminologia LOGSE i la confidencialitat.

## Mapa ràpid

| Camí | Què hi ha |
|:-----|:----------|
| `src/config/simulatorConfig.ts` | Identitat, marc legal LOGSE, 6 estacions, glossari i referències |
| `src/lib/*.ts` | Motors purs: `waste`, `ppeIsolation`, `vitalsBalance`, `sterilization`, `odontogram`, `trapCases`, `evidence`, `badges`, `exportSchema`, `panicRgpd`, `db` |
| `src/modules/stations/` | Les 6 estacions (React) |
| `src/modules/teacher/TeacherDashboard.tsx` | Panell docent |
| `src/components/` | `auth/`, `rgpd/`, `shared/` (inclou `LicenseFooter`) |
| `docs/` | `OKF_NODE_TEMPLATE.md` (node `TCAI-SIM-01`), `SESSION_LOG.md` |
| `index.md` | Índex del bundle OKF v0.3 (enllaços a README, NOTICE, AGENTS, ADR i node pont) |
| `docs/adr/` | Decisions: zero IA runtime, terminologia LOGSE, offline PWA/Wrangler |
| `docs/PAQUET_LLM_CASOS.md` | Paquet per generar casos nous en JSON (regles LOGSE i anti-al·lucinació) |
| `NOTICE.md` | Art. 50 RIA, OIA-04/05/07, MIAE v2.1, OKF v0.3, RGPD, art. 32 TRLPI |

---

---

<sub>**Peu opcional · entorn privat de l’autor** (no cal per col·laborar).</sub>

<sub>Només per a l’entorn de desenvolupament de Josep.</sub>

- Node Linux del contenidor: `export PATH=/opt/hermes/tools/node-26.12.1-linux-arm64/bin:$PATH`
- Ruta de treball dins el contenidor: `/opt/data/vault/tcai-sim`
- El repo propi és `jmonta23-okf/tcai-sim`; el vault no s’ha de versionar a cap altre repo.
