# ADR 0002 · Terminologia LOGSE pura

- **Estat:** acceptat
- **Data:** 2026-12-28
- **Context:** TCAI-SIM (v1.1.0)

## Context

El CFGM de Cures Auxiliars d’Infermeria es regeix pel **Decret 203/1997** (DOGC núm. 2464) i els
**RD 546/1995** i **RD 558/1995**, amb terminologia pròpia de la LOGSE: **Crèdits**, **Objectius
Terminals (OT)**, **Indicadors d’Assoliment** i **Línies Vermelles (LV)**. Mesclar-la amb la
terminologia LOE (MP, RA, CA) confon l’alumnat i incompleix el marc normatiu del cicle.

## Decisió

- Tots els textos del simulador (configuració, glossari, casos, documentació) fan servir **només**
  terminologia LOGSE pura.
- Els camps de dades són `otTags` (mai `raTags`), i els crèdits s’etiqueten `C1`…`C13`.
- El test `normativeIntegrity.test.ts` vigila que no apareguin tokens `MP`, `RA` ni `CA` als textos
  del cicle.

## Conseqüències

- Coherència amb la programació didàctica del cicle i amb el node OKF `TCAI-SIM-01`.
- Els continguts nous (inclosos els generats amb el `PAQUET_LLM_CASOS.md`) han de respectar
  aquesta regla; el test ho atura si no és així.
