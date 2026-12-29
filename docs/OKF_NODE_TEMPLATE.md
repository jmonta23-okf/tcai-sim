# Node OKF · TCAI-SIM-01

Node del graf de coneixement del centre per a **TCAI-SIM · Hospital / Residència Blanxart**.
Substitueix els valors entre `<…>` si adaptes el simulador a un altre cicle.

```yaml
---
id: TCAI-SIM-01
type: Simulador
title: "TCAI-SIM · Hospital / Residència Blanxart"
short_name: "TCAI-SIM"
version: "1.1.0"
status: actiu
license: CC BY-SA 4.0
cycle: "CFGM Cures Auxiliars d'Infermeria (TCAI)"
cycle_code: TCAI
level: grau-mitja
legal_framework: "Decret 203/1997 (DOGC núm. 2464) · RD 546/1995 · RD 558/1995 · Decret 27/1999 (DOGC núm. 2828) · Llei 41/2002 · LOPS 44/2003 · Decret 150/2017 · RIA (UE) 2024/1689 (art. 50)"
normative_reference: "Decret 203/1997, de 30 de juliol (DOGC núm. 2464)"
data_reference_date: 2026-12-01
repo_url: "https://github.com/jmonta23-okf/tcai-sim"
demo_url: "https://tcai-sim.jmonta23.workers.dev"
terminology: LOGSE
stations:
  - id: residus
    label: "Residus sanitaris"
    route: "/residus"
    objects_terminal: [OT5]
    lv: "punxant/tallant o citotòxic al Grup I o II"
  - id: mans-epi
    label: "Higiene de mans, EPIs i aïllaments"
    route: "/mans-epi"
    objects_terminal: [OT4]
    lv: "mascareta abans que els guants contaminats"
  - id: constants
    label: "Constants vitals, O₂ i balanç hídric"
    route: "/constants"
    objects_terminal: [OT4]
    lv: "SatO₂ > 95 % en MPOC · vaselina amb O₂"
  - id: esterilitzacio
    label: "Esterilització i Spaulding"
    route: "/esterilitzacio"
    objects_terminal: [OT4, OT9]
  - id: odontograma
    label: "Odontograma FDI"
    route: "/odontograma"
    objects_terminal: [OT9]
  - id: trap-cases
    label: "Trap Cases i Línies Vermelles"
    route: "/trap-cases"
    objects_terminal: [OT1, OT7, OT8, OT13]
glossary_terms: [FEFO, Spaulding, UPP/LPP, FDI, MPOC, Haldane, NANDA/NOC/NIC, LOPS, traçabilitat, Grup III]
references: [decret-203-1997, decret-27-1999, llei-41-2002, lops-44-2003, erc-2025]
ai_runtime: false
oia: [OIA-04, OIA-05, OIA-07]
human_in_the_loop: true
tags: [simulador, formacio-professional, sanitari, tcai, logse, okf]
---

# TCAI-SIM · Hospital / Residència Blanxart

## Finalitat

Practicar procediments del CFGM de Cures Auxiliars d’Infermeria amb 6 estacions interactives,
avaluació per evidències reals i Línies Vermelles (hard gates) que reprodueixen errors inacceptables
en la pràctica professional.

## Estacions

| Estació | Ruta | Línia Vermella |
|:--------|:-----|:---------------|
| 1 · Residus sanitaris (Decret 27/1999) | `/residus` | Punxant/tallant o citotòxic al Grup I o II |
| 2 · Higiene de mans, EPIs i aïllaments | `/mans-epi` | Mascareta abans que els guants contaminats |
| 3 · Constants, O₂ i balanç hídric | `/constants` | SatO₂ > 95 % en MPOC · vaselina amb O₂ |
| 4 · Esterilització i Spaulding | `/esterilitzacio` | — |
| 5 · Odontograma FDI | `/odontograma` | — |
| 6 · Trap Cases (12 casos) | `/trap-cases` | 4 casos LV (`LV`, `LV-T4`, `LV2`) |

## Dades i privadesa

- Dades 100 % locals (IndexedDB); exportació pseudonimitzada per defecte (`schemaVersion: 1`).
- Cap IA en temps d’execució (OIA-07); zero inferència emocional (OIA-04); zero qualificació automàtica (OIA-05).
- Pànic RGPD en 2 passos (escriure `ESBORRAR`); mapa local opcional àlies↔NIA.
- Terminologia LOGSE pura: Crèdits, Objectius Terminals (OT), Indicadors d’Assoliment i Línies Vermelles (LV).

## Avaluació

Evidències reals (`actionLogs`) per estació + 6 insígnies formatives (Guardià dels Residus, Mans Netes,
Mestre de Constants, Cadena Estèril, Escriba Dental FDI, Detector de Línies Vermelles).
```

---

## Matriu de 5 criteris per avaluar candidats a simulador

Abans de crear una estació o un simulador nou, puntua el candidat de l’1 al 5 en cada criteri
(5 = molt favorable). **Llindar orientatiu: 18/25**; si algun dels tres primers baixa de 3, descarta’l
o replanteja’n l’abast.

| # | Criteri | Pregunta que respon | 1 (baix) | 5 (alt) |
|:-:|:--------|:---------------------|:---------|:--------|
| 1 | **Procedimental** | Es pot practicar un *procediment* (no només memoritzar)? | Només teoria | Procediment seqüencial amb decisions |
| 2 | **Repetibilitat** | L’alumnat el pot repetir tantes vegades com calgui sense cost ni risc? | Una sola vegada | Iteració lliure i segura |
| 3 | **Complexitat interactiva** | Cal interactuar amb dades, estats o casos reals del crèdit? | 1 clic | Flux amb estat, errors i feedback |
| 4 | **Dades disponibles** | Hi ha dades públiques/sintètiques suficients i verificables? | No n’hi ha | Fonts oficials abundants |
| 5 | **Mida de mercat** | El fan servir altres cicles/centres o només un grup? | Un grup | Diversos cicles i centres |

| Criteri | Puntuació (1–5) | Justificació breu |
|:--------|:----------------:|:------------------|
| Procedimental | | |
| Repetibilitat | | |
| Complexitat interactiva | | |
| Dades disponibles | | |
| Mida de mercat | | |
| **Total** | **/25** | |
