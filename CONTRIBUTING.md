# Guia per contribuir · TCAI-SIM

Aquesta plantilla la fa servir professorat de Formació Professional. **No cal saber programar** per ajudar: un error normatiu detectat a classe o una millora pedagògica són tan valuosos com un pedaç de codi.

## Per a docents

1. Obre un **Issue** al repositori i tria una de les plantilles:
   - **«🧾 Error normatiu o de codi»** — una cita, un codi o una regla no és correcta.
   - **«🎓 Millora pedagògica»** — proposta d’activitat, cas, guia o instrument d’avaluació.
   - **«🐞 Error de funcionament»** — alguna cosa no funciona com hauria.
2. Explica **què** passa i **què** hauria de passar, amb la font oficial si n’hi ha.
3. Si tens dubtes, obre un issue amb la plantilla de bug i ho mirem junts.

> Cap cita normativa no s’incorpora sense contrastar-la amb la font oficial. Vegeu `AGENTS.md`.

## Per a desenvolupadors/res

```bash
git clone https://github.com/jmonta23-okf/tcai-sim.git
cd tcai-sim
npm ci            # dependències exactes del lockfile
npx tsc -b        # 0 errors
npm run lint      # 0 errors i 0 warnings
npm test          # Vitest (12 fitxers)
npm run build     # dist/ + dist/sw.js
npm run preview   # serveix dist/
```

- Node: `>= 20.19` (recomanat `>= 22.12 LTS`).
- El CI (`.github/workflows/ci.yml`, Node 22) executa les cinc passes: `npm ci`, `tsc -b`, `lint`, `test`, `build`.
- Variables d’entorn: `VITE_TEACHER_PIN` (per defecte `1234`) i `VITE_DEV_MODE` (`false`) — vegeu el `README.md`. No es crea `.env.example`.
- Normes: sense `as any`, sense `eslint-disable`, sense `window.confirm`; estat derivat amb `useMemo`; el Service Worker es genera sol al build; res de Google Fonts ni peticions externes.
- **Terminologia LOGSE pura** (Crèdits, Objectius Terminals, Indicadors d’Assoliment, Línies Vermelles): no introdueixis terminologia LOE.
- No facis servir ni copiïs casos dels dossiers restringits; tots els pacients han de ser ficticis i nous.

## Pull requests

1. Branca pròpia (`fix/...`, `docs/...`, `feat/...`), canvi focalitzat.
2. Descriu **què** i **per què**, i com ho has verificat (comandes i sortida).
3. Referències a l’issue relacionat.
4. No facis canvis de llicència ni de normativa sense revisió docent (vegeu `AGENTS.md`).

## Llicències

- Codi: **GNU GPL v3.0** (`LICENSE`).
- Continguts i documentació: **CC BY-SA 4.0** (`LICENSE-CONTENT.md`).
- Declaració d’ús d’IA i RGPD: `NOTICE.md`.
