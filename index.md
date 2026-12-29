---
okf_version: "0.3"
id: TCAI-SIM-BUNDLE
title: "TCAI-SIM · Hospital / Residència Blanxart"
type: Bundle
repo_url: "https://github.com/jmonta23-okf/tcai-sim"
demo_url: "https://tcai-sim.jmonta23.workers.dev"
license: CC BY-SA 4.0
ai_runtime: false
miae_version: "2.1"
---

# Bundle OKF · TCAI-SIM

Índex descriptiu del bundle de coneixement i del simulador **TCAI-SIM** (CFGM de Cures Auxiliars
d’Infermeria, terminologia LOGSE — Decret 203/1997). Versió del bundle: **v1.3.0** · OKF **0.3**
(trust/freshness).

## Documents principals

| Document | Contingut |
|:---------|:----------|
| [`README.md`](README.md) | Visió general, 7 estacions, stack, privadesa, qualitat |
| [`NOTICE.md`](NOTICE.md) | Art. 50 RIA, OIA-04/05/07, MIAE v2.1, RGPD, art. 32 TRLPI |
| [`AGENTS.md`](AGENTS.md) | Regles per a agents: LOGSE pura, confidencialitat, DoD |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Com contribuir (docents i desenvolupament) |
| [`docs/OKF_NODE_TCAI-SIM-01.md`](docs/OKF_NODE_TCAI-SIM-01.md) | Node pont llest per enganxar al vault `TCAI-OKF` |
| [`docs/OKF_NODE_TEMPLATE.md`](docs/OKF_NODE_TEMPLATE.md) | Plantilla de node + matriu de 5 criteris |
| [`docs/PAQUET_LLM_CASOS.md`](docs/PAQUET_LLM_CASOS.md) | Paquet LLM per generar casos nous (JSON + regles) |
| [`docs/SESSION_LOG.md`](docs/SESSION_LOG.md) | Registre de sessions (fins a v1.3.0) |

## Decisions d’arquitectura (ADR)

- [`docs/adr/0001-zero-ia-runtime.md`](docs/adr/0001-zero-ia-runtime.md) — Zero IA en temps d’execució.
- [`docs/adr/0002-terminologia-logse.md`](docs/adr/0002-terminologia-logse.md) — Terminologia LOGSE pura.
- [`docs/adr/0003-offline-pwa-wrangler.md`](docs/adr/0003-offline-pwa-wrangler.md) — Offline-first: PWA + Service Worker + Wrangler.

## Estat de confiança (OKF v0.3)

- Els 12 Trap Cases i els 8 casos d’«Audita la IA» tenen `OkfProvenance` amb `verified.by:
  process:kai-audit` (verificació automàtica) i `staleAfter` dinàmic (`courseEndIso()`).
- Cap entrada no està marcada com a `human:` fins que el docent titular la revisi manualment.
- Els casos importats des del panell docent queden com a `process:teacher-import-pending`; les revisions declarades dins un `ClassroomPack` es mostren com a `declared-in-pack` (mai `human-reviewed`).
