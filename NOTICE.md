# NOTICE — TCAI-SIM · Hospital / Residència Blanxart

**Autor i titular dels drets:** Josep Montañà Piqué
**Repositori:** <https://github.com/jmonta23-okf/tcai-sim>
**Llicència dual:** codi sota GNU GPL v3.0 (`LICENSE`) · documentació i continguts sota CC BY-SA 4.0 (`LICENSE-CONTENT.md`)

---

## 1. Declaració transparent d’ús d’IA (art. 50 RIA) — OIA-07

> **Reglament (UE) 2024/1689 d’Intel·ligència Artificial (RIA / AI Act)** — obligacions de transparència per a sistemes d’IA (art. 50) i calendari d’aplicació establert amb el **Reglament (UE) 2026/1744** (*Digital Omnibus on AI*):
>
> - **Art. 5 (pràctiques prohibides) i art. 4 (alfabetització en IA) en la seva redacció inicial: 2 de febrer de 2025.** El Reglament (UE) 2026/1744 en fixa la redacció aplicable de l’**art. 4** des del **27 de juliol de 2026**.
> - **Art. 50 (obligacions de transparència): 2 d’agost de 2026.**
> - **2 de desembre de 2026:** entren en vigor les **noves pràctiques prohibides de l’art. 5(1)(ba)–(bb)** i finalitza la pròrroga de l’**art. 111(4)** pel que fa al **marcatge de l’art. 50.2**.
> - **Annex III (sistemes d’IA d’alt risc, inclosa l’educació): 2 de desembre de 2027.**
> - **Annex I (sistemes d’IA d’alt risc integrats en productes): 2 d’agost de 2028.**
>
> Aquesta aplicació no incorpora cap sistema d’IA en temps d’execució, per tant no hi concorre cap d’aquestes obligacions; es documenta per transparència.

### 1.1 Què passa en temps d’execució

**No hi ha cap sistema d’IA en temps d’execució.** TCAI-SIM és **100 % determinista i local**:

- Tota la lògica (classificació de residus, EPIs, constants, Spaulding, odontograma, Trap Cases) és codi propi al mateix navegador.
- No es criden serveis externs d’IA, ni per a respostes ni per a puntuacions.
- El Service Worker, el panell docent i els càlculs funcionen sense connexió.
- Les dades de l’alumnat **no surten mai** del navegador (IndexedDB local).

### 1.2 Garanties OIA

| Codi | Compromís verificable |
|:-----|:----------------------|
| **OIA-04** | **Zero inferència emocional**: l’aplicació no analitza emocions, to de veu, text lliure ni comportament per inferir estats afectius. La reflexió metacognitiva és text lliure que només llegeix el docent. |
| **OIA-05** | **Zero qualificació automàtica per IA**: les insígnies i els percentatges són formatius i orientatius; la qualificació oficial és sempre competència del docent. |
| **OIA-07** | **Declaració visible**: aquesta nota i el `LicenseFooter` de la interfície declaren l’absència d’IA en temps d’execució. |
| **MIAE v2.1** | **Desenvolupament: Nivell 4** (cocreació humà-IA amb revisió docent final) · **Ús d’alumnat: Nivell 0** (sense IA en temps d’execució). |
| **OKF v0.3** | **Trust/freshness**: cada Trap Case i cada cas d’«Audita la IA» porta procedència `OkfProvenance` (`generated`, `verified`, `staleAfter`, `sources`). La verificació automàtica és `process:kai-audit`; només el prefix `human:` compta com a revisió docent local; les revisions declarades dins un `ClassroomPack` es mostren com a `declared:` (`declared-in-pack`, «📄 Revisió declarada al fitxer», no verificada localment). Els casos importats queden com a `process:teacher-import-pending`. `staleAfter` es calcula amb `courseEndIso()` segons el curs acadèmic. |
| **OIA-08 / OIA-10 / OIA-29** | Revisió humana obligatòria de continguts pedagògics i normatius; cap agent no valida normativa pel seu compte; les dades d’alumnes no es pugen a eines d’IA externes. |

### 1.3 Ús d’IA durant el desenvolupament (MIAE v2.1 · Nivell 4)

El simulador s’ha **dissenyat i programat amb assistència d’eines d’IA com a suport de desenvolupament** (generació i revisió de codi, redacció i revisió de documentació). El procés ha estat **home-màquina (human-in-the-loop)**:

- **Decisió pedagògica, disseny curricular, validació normativa i revisió final:** responsabilitat exclusiva de **Josep Montañà Piqué**.
- Les eines d’IA no són un component del producte lliurat.

### 1.4 Contingut clínic

Tots els pacients, casos i situacions són **100 % nous, ficticis i sintètics**. **No és consell clínic** ni ha de fer-se servir per a decisions assistencials. Els casos dels dossiers restringits d’altres projectes no s’han consultat ni copiat.

---

## 2. Marc legal i normatiu (terminologia LOGSE)

- **Decret 203/1997, de 30 de juliol** (DOGC núm. 2464) — ordenació dels ensenyaments de Formació Professional específica i currículum del CFGM de Cures Auxiliars d’Infermeria.
- **Reial Decret 546/1995** i **Reial Decret 558/1995**, de 7 d’abril — títol i ensenyaments mínims del cicle.
- **Decret 27/1999, de 2 de febrer** (DOGC núm. 2828) — gestió dels residus sanitaris (Grups I–IV).
- **Llei 41/2002, de 14 de novembre** — autonomia del pacient i documentació clínica (veracitat, traçabilitat, zero Tipp-Ex).
- **Llei 44/2003 (LOPS)**, de 21 de novembre — ordenació de les professions sanitàries (no intrusisme).
- **Decret 150/2017** — marc de la formació professional a Catalunya.
- **Reglament (UE) 2024/1689 (RIA)**, art. 50 — transparència dels sistemes d’IA.
- **OMS** — 5 moments de la higiene de mans; **CDC-HICPAC** — precaucions d’aïllament; **ERC Guidelines 2025 (Adult BLS)** — SVB i DEA.

---

## 3. Protecció de dades personals (RGPD / LOPDGDD) i *Orientacions IA 2026*

| Mesura | Implementació |
|:-------|:--------------|
| **Cap sortida de dades** | Tot en IndexedDB / memòria; cap petició a servidors propis ni de tercers. |
| **Pànic RGPD en 2 passos** | Diàleg accessible amb focus trap i confirmació escrivint `ESBORRAR`. **Alumne:** esborra només les dades del codi actiu (accions, reflexió, intents, progrés d’auditoria i perfil), sense tocar els casos personalitzats del docent, el mapa àlies↔NIA, el paquet de l’aula ni altres alumnes. **Docent (només des del panell, protegit pel PIN):** esborrat total del navegador. En tots dos casos es **preserva la caché app-shell del Service Worker**. |
| **Exportació pseudonimitzada per defecte** | El payload surt només amb `studentId` (codi/àlies) i omet el camp `studentAlias`; si el codi és invàlid es fa servir la marca pseudonimitzada `ANONIM`. El CSV agregat surt **sense NIA per defecte** (opt-in expressament marcat com a dada personal identificativa). |
| **Identificació de l’alumnat** | El camp d’accés rebutja DNI/NIE i espais i avisa de no posar el nom real. |
| **Prohibició de pujar JSONs d’alumnes a IA externa** | Avís permanent al panell docent i al resum de l’alumne (`DataSensitivityWarning`). |
| **Sessions docents** | `sessionStorage` (caduca en tancar la pestanya); el PIN és un bloqueig d’UX, no seguretat. |
| **Mapa àlies↔NIA** | Opcional, local del docent, sense DNI en clar; el NIA és el **Número d’Identificació de l’Alumne** (dada personal identificativa) i no s’exporta mai amb els payloads. |
| **Minimització** | Només accions necessàries per a l’avaluació per evidències (estació, acció, data, durada, error). |

**Referència oficial:** *Generalitat de Catalunya. Departament d’Educació i Formació Professional (2026, setembre). Orientacions per a l’ús de la intel·ligència artificial als centres educatius. CC BY 4.0.* Aquesta aplicació s’hi alinea: cap decisió avaluativa automatitzada, revisió humana obligatòria i transparència sobre l’ús d’IA en el desenvolupament.

---

## 4. Propietat intel·lectual, normativa i dret de cita (art. 13 i art. 32 TRLPI)

- **Art. 13 TRLPI (exclusió de protecció):** les **disposicions legals o reglamentàries** i els seus actes, acords, deliberacions i resolucions oficials **no són objecte de propietat intel·lectual**. El text de la normativa citada (Decret 203/1997, Decret 27/1999, Llei 41/2002, LOPS 44/2003, RIA, etc.) es cita per aquesta via, com a dret vigent.
- **Art. 32 TRLPI (cita i il·lustració docent):** per a la resta d’obres divulgades (guies, manuals, articles), les cites literals breus es fan a títol de **cita docent** amb finalitat il·lustrativa o docent, indicant la font i l’autoria.
- La resta de continguts didàctics, escenaris, textos i pacients d’exemple són originals de l’autor, sota CC BY-SA 4.0.

---

## 5. Avaluació docent

L’aplicació **no substitueix l’avaluació del professorat**. Les insígnies i els percentatges d’evidència són **gamificació formativa**. Qualsevol qualificació oficial derivada de la seva utilització resta **pendent del vist-i-plau del docent** del centre i ha d’atenir-se a la programació didàctica i a la normativa d’avaluació vigent.

---

## 6. Contacte i contribucions

- Issues: <https://github.com/jmonta23-okf/tcai-sim/issues>
- Política d’aportacions: vegeu `CONTRIBUTING.md` i `AGENTS.md` (revisió humana obligatòria).
