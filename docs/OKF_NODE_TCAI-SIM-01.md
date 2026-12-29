---
id: TCAI-SIM-01
type: Simulador
okf_version: "0.3"
title: "TCAI-SIM · Hospital / Residència Blanxart"
short_name: "TCAI-SIM"
version: "1.1.0"
status: actiu
licencia: CC BY-SA 4.0
license_code: GPL-3.0-only
cycle: "CFGM Cures Auxiliars d'Infermeria (TCAI)"
cycle_code: TCAI
level: grau-mitja
terminology: LOGSE
legal_framework: "Decret 203/1997 (DOGC núm. 2464) · RD 546/1995 · RD 558/1995 · Decret 27/1999 (DOGC núm. 2828) · Llei 41/2002 · LOPS 44/2003 · Decret 150/2017 · RIA (UE) 2024/1689 (art. 50)"
normative_reference: "Decret 203/1997, de 30 de juliol (DOGC núm. 2464)"
data_reference_date: 2026-12-01
repo_url: "https://github.com/jmonta23-okf/tcai-sim"
demo_url: "https://tcai-sim.jmonta23.workers.dev"
credits_covered: [C1, C4, C7, C8, C9, C13]
objects_terminal: [OT1, OT4, OT5, OT7, OT8, OT9, OT13]
miai: "MIAE v2.1 — Desenvolupament: Nivell 4 (cocreació humà-IA) · Ús d'alumnat: Nivell 0 (sense IA)"
ai_runtime: false
oia: [OIA-04, OIA-05, OIA-07, OIA-29]
okf_trust:
  verified_by: "process:kai-audit"
  stale_after: 2027-06-30
  human_reviewed: false
  pending_teacher_validation: true
stations:
  - id: residus
    label: "Residus sanitaris"
    route: "/residus"
    credit: C1
    objects_terminal: [OT5]
    lv: "punxant/tallant o citotòxic al Grup I o II"
  - id: mans-epi
    label: "Higiene de mans, EPIs i aïllaments"
    route: "/mans-epi"
    credit: C4
    objects_terminal: [OT4]
    lv: "mascareta abans que els guants contaminats"
  - id: constants
    label: "Constants vitals, O₂ i balanç hídric"
    route: "/constants"
    credit: C4
    objects_terminal: [OT4]
    lv: "SatO₂ > 95 % en MPOC · vaselina amb O₂"
  - id: esterilitzacio
    label: "Esterilització i Spaulding"
    route: "/esterilitzacio"
    credit: C4, C9
    objects_terminal: [OT4, OT9]
  - id: odontograma
    label: "Odontograma FDI"
    route: "/odontograma"
    credit: C9
    objects_terminal: [OT9]
  - id: trap-cases
    label: "Trap Cases i Línies Vermelles"
    route: "/trap-cases"
    credit: C1, C7, C8, C13
    objects_terminal: [OT1, OT7, OT8, OT13]
  - id: audit-ai
    label: "Audita la IA"
    route: "/audita-la-ia"
    credit: C4, C7, C9, C13
    objects_terminal: [OT1, OT7]
tags: [simulador, formacio-professional, sanitari, tcai, logse, okf, v1.1.0]
---

# TCAI-SIM-01 · Node pont per al vault `TCAI-OKF`

Aquest fitxer és el **node pont** del simulador per enganxar-lo al graf `TCAI-OKF` (vault del
centre). Copia el bloc YAML a un node del tipus `Simulador` i enllaça’l amb els crèdits i els
objectius terminals coberts.

## Crèdits coberts

| Crèdit | Estacions / casos |
|:-------|:------------------|
| **C1** | Residus sanitaris · Trap Cases (cadena de fred/FEFO) |
| **C4** | Higiene de mans, EPIs i aïllaments · Constants vitals, O₂ i balanç hídric · Esterilització · SVB/DEA |
| **C7** | No intrusisme · NANDA/NOC/NIC · Risc autolític · Normativa i cites inventades |
| **C8** | Secret professional / dades · Anti-infoxicació |
| **C9** | Esterilització i Spaulding · Odontograma FDI |
| **C13** | Zero Tipp-Ex · Documentació clínica (Llei 41/2002) |

## Terminologia i marc normatiu

- **Terminologia LOGSE pura** (Decret 203/1997): Crèdits, Objectius Terminals (OT), Indicadors
  d’Assoliment i Línies Vermelles (LV). Cap terme LOE.
- **Marc legal:** Decret 203/1997 (DOGC núm. 2464) · RD 546/1995 · RD 558/1995 · Decret 27/1999
  (DOGC núm. 2828) · Llei 41/2002 · LOPS 44/2003 · Decret 150/2017 · RIA (UE) 2024/1689 (art. 50).

## Dades, privadesa i IA

- Dades 100 % locals (IndexedDB); exportació pseudonimitzada per defecte (`schemaVersion: 1`).
- **MIAE v2.1:** Desenvolupament **Nivell 4** (cocreació humà-IA) · Ús d’alumnat **Nivell 0** (sense IA).
- Cap IA en temps d’execució (OIA-07); zero inferència emocional (OIA-04); zero qualificació
  automàtica (OIA-05); els casos «Audita la IA» són exemples estàtics (OIA-29).
- Pànic RGPD en 2 passos (`ESBORRAR`); mapa local opcional àlies↔NIA.

## Governança OKF v0.3

- `verified.by: process:kai-audit` (revisió automàtica) · `staleAfter: 2027-06-30` (curs 2026-2027).
- **Pendent de revisió humana**: cap entrada no està marcada com a `human:` fins que el docent
  titular la revisi. Els casos importats queden com a `process:teacher-import-pending`.

## Enllaços

- Repositori: <https://github.com/jmonta23-okf/tcai-sim>
- Demo: <https://tcai-sim.jmonta23.workers.dev>
- Llicència de continguts: **CC BY-SA 4.0** · Codi: **GPL-3.0-only**
- Paquet per generar casos nous: `docs/PAQUET_LLM_CASOS.md`
