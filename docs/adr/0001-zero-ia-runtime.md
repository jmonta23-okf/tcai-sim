# ADR 0001 · Zero IA en temps d’execució

- **Estat:** acceptat
- **Data:** 2026-12-28
- **Context:** TCAI-SIM (v1.1.0)

## Context

El simulador s’adreça a alumnat de Formació Professional i tracta dades d’aula. Cal garantir que
cap decisió pedagògica o qualificació no depengui d’un model d’IA i que l’aplicació funcioni sense
xarxa ni serveis de tercers.

## Decisió

- **Cap sistema d’IA en temps d’execució**: tota la lògica (residus, EPI, constants, Spaulding,
  odontograma, Trap Cases i «Audita la IA») és codi determinista al navegador.
- Els casos d’«Audita la IA» són **exemples estàtics** creats per entrenar el pensament crític
  (nota visible `OIA-29`): no es crida cap model.
- **OIA-04**: cap inferència emocional. **OIA-05**: cap qualificació automàtica per IA.
  **OIA-07**: declaració visible a `NOTICE.md` i al `LicenseFooter`.
- Ús d’IA només **durant el desenvolupament** (MIAE v2.1, Nivell 4 de cocreació humà-IA; ús
  d’alumnat Nivell 0).

## Conseqüències

- Funciona offline i és auditable.
- Les insígnies són formatives: la qualificació oficial és sempre del docent.
- Qualsevol funcionalitat futura amb IA requeriria un nou ADR i una declaració RIA (art. 50).
