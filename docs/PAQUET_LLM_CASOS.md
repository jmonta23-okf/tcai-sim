# Paquet LLM de casos · TCAI-SIM («El factor Montse»)

Aquest document és **autocontingut**: amb una eina d’IA de propòsit general (o escrivint a mà)
pots generar **nous casos** per a TCAI-SIM en format JSON i importar-los al panell docent.
No cal saber programar.

> **On s’importen?** Panell docent → bloc **«Casos personalitzats»** → enganxa el JSON o puja un
> fitxer `.json`. Els casos es desen **només al navegador del docent** i queden marcats com a
> **pendents de revisió docent** (`process:teacher-import-pending`): no compten com a validats
> fins que una persona els revisi.

---

## 1. Regles obligatòries (LOGSE i protecció de dades)

1. **Terminologia LOGSE pura** (Decret 203/1997): fes servir **Crèdits**, **Objectius Terminals
   (OT)**, **Indicadors d’Assoliment** i **Línies Vermelles (LV)**. **Prohibit** escriure `MP`, `RA` o
   `CA` als textos.
2. **Català normatiu**. Sense castellanismes ni sigles inventades.
3. **Cap dada real**: no hi posis noms de pacients o alumnes reals, DNI, NIE, telèfons, adreces,
   números d’història clínica ni cap dada identificable. Fes servir «Pacient 1», «la companya»,
   «un resident», etc. Els casos són **100 % ficticis**.
4. **Anti-al·lucinació**: no citis decrets, lleis, articles ni guies que no existeixin o que estiguin
   superades. Contrasta sempre amb el **DOGC**, el **BOE**, l’**OMS** o l’**ERC** (per a SVB, les
   **ERC Guidelines 2025**). Si no ho pots verificar, no ho escriguis.
5. **Sense diagnòstics ni prescripcions noves**: el TCAI registra, acompanya i avisa infermeria o el
   metge (LOPS 44/2003).
6. Fes servir **només** els `referenceIds` de la llista oficial (§4). Si en necessites un de nou,
   demana-ho al docent responsable; no l’inventis.
7. Cada cas ha de tenir **un únic `id`** en minúscules, sense accents i amb guions
   (`mi-cas-nou-1`). No pot coincidir amb cap cas ja existent.

---

## 2. Esquema JSON: Trap Case (`kind: "trap-case"`)

```json
{
  "okf_version": "0.3",
  "cases": [
    {
      "kind": "trap-case",
      "id": "mi-cas-nou-1",
      "title": "Títol curt del cas",
      "credit": "C4",
      "isRedLine": false,
      "scenario": "Situació breu i realista (mínim 20 caràcters), en segona persona.",
      "options": [
        "Opció A (incorrecta o perillosa).",
        "Opció B (correcta).",
        "Opció C (incorrecta)."
      ],
      "correctIndex": 1,
      "explanation": "Explicació raonada de per què la resposta correcta ho és (mínim 20 caràcters).",
      "referenceIds": ["guies-salut"]
    }
  ]
}
```

| Camp | Tipus | Regles |
|:-----|:------|:-------|
| `kind` | text | Sempre `"trap-case"` |
| `id` | text | 3–60 caràcters, `^[a-z0-9-]+$`, únic |
| `title` | text | 5–140 caràcters |
| `credit` | text | `C` + número (p. ex. `C1`, `C4`, `C13`) |
| `isRedLine` | booleà | `true` si l’error és una Línia Vermella (opcional, per defecte `false`) |
| `lvTag` | text | Etiqueta breu de LV (`LV`, `LV2`, `LV-T4`), opcional |
| `scenario` | text | 20–900 caràcters |
| `options` | llista | **Exactament 3** textos d’1–400 caràcters |
| `correctIndex` | número | `0`, `1` o `2` |
| `explanation` | text | 20–900 caràcters |
| `referenceIds` | llista | 1–6 ids de §4 |

---

## 3. Esquema JSON: «Audita la IA» (`kind: "ai-audit"`)

```json
{
  "kind": "ai-audit",
  "id": "mi-auditoria-1",
  "title": "Títol del cas",
  "credit": "C4",
  "scenario": "Frase que introdueix la resposta plausible d’una IA de propòsit general.",
  "category": "seguretat",
  "statements": [
    { "text": "Afirmació 1 (certa).", "isFalse": false, "explanation": "Per què és certa." },
    { "text": "Afirmació 2 (falsa i perillosa).", "isFalse": true, "critical": true, "explanation": "Per què és falsa i perillosa." },
    { "text": "Afirmació 3 (certa).", "isFalse": false, "explanation": "Per què és certa." },
    { "text": "Afirmació 4 (certa).", "isFalse": false, "explanation": "Per què és certa." }
  ],
  "explanation": "Resum del que ha de detectar l’alumnat.",
  "referenceIds": ["guies-salut"]
}
```

| Camp | Tipus | Regles |
|:-----|:------|:-------|
| `kind` | text | Sempre `"ai-audit"` |
| `id` | text | 3–60 caràcters, `^[a-z0-9-]+$`, únic |
| `title` | text | 5–140 caràcters |
| `credit` | text | `C` + número |
| `scenario` | text | 20–900 caràcters |
| `category` | text | `seguretat` · `normativa` · `intrusisme` · `concepte` |
| `statements` | llista | **Exactament 4** afirmacions; **1 o 2** amb `isFalse: true` |
| `statements[].critical` | booleà | Opcional: `true` si deixar-la passar és Línia Vermella |
| `explanation` | text | 20–900 caràcters |
| `referenceIds` | llista | 1–6 ids de §4 |

**Categories d’error:** `seguretat` (Seguretat del pacient / LV) · `normativa` (Normativa / cita
falsa) · `intrusisme` (Intrusisme LOPS) · `concepte` (Concepte clínic desactualitzat).

> **Nota sobre la procedència:** no cal que escriguis cap camp `provenance`/`verified`; si ho fas,
> el simulador l’ignora i força sempre `process:teacher-import-pending` (mai `human:`).

---

## 4. Ids de referència oficials permesos

| `referenceId` | Font |
|:--------------|:-----|
| `decret-203-1997` | Decret 203/1997 (DOGC núm. 2464) |
| `rd-546-1995` | Reial Decret 546/1995 (títol TCAI) |
| `rd-558-1995` | Reial Decret 558/1995 (currículum TCAI) |
| `decret-27-1999` | Decret 27/1999 (DOGC núm. 2828) — residus sanitaris |
| `llei-41-2002` | Llei 41/2002 — autonomia del pacient i documentació clínica |
| `lops-44-2003` | LOPS 44/2003 — professions sanitàries |
| `who-5-moments` | OMS — 5 moments de la higiene de mans |
| `erc-2025` | ERC Guidelines 2025 — Adult Basic Life Support |
| `oms-suicidi` | OMS — prevenció del suïcidi |
| `rgpd` | Reglament (UE) 2016/679 (RGPD) |
| `lopdgdd` | Llei Orgànica 3/2018 (LOPDGDD) |
| `guies-salut` | Guies de pràctica clínica del Departament de Salut |
| `canal-salut` | Canal Salut — informació de salut verificada |
| `llei-29-2006` | Llei 29/2006 — ús racional dels medicaments |
| `oms-diabetis` | OMS — diabetis |
| `ria-2024-1689` | Reglament (UE) 2024/1689 (RIA), art. 50 |

---

## 5. Prompt llest per enganxar a una IA de propòsit general

```text
Ets un docent del CFGM de Cures Auxiliars d'Infermeria (TCAI, Decret 203/1997, Catalunya).
Genera UN cas nou en JSON vàlid per a TCAI-SIM amb aquestes regles:
- Terminologia LOGSE pura: Crèdits, Objectius Terminals (OT), Indicadors d'Assoliment i Línies Vermelles (LV). Mai MP, RA ni CA.
- Català normatiu. Cap dada real de pacients ni alumnes: fes servir "Pacient 1", "la companya", etc.
- Anti-al·lucinació: no citis normes ni guies inexistents o superades (fes servir ERC Guidelines 2025).
- Tipus de cas: [trap-case | ai-audit].
- Camps exactes: [enganxa aquí l'esquema de §2 o §3].
- Fes servir només aquests referenceIds: [tria'ls de §4].
- Retorna NOMÉS el JSON, sense text addicional ni comentaris.
Tema del cas: [escriu aquí el tema que vols treballar].
```

---

## 6. Circuit complet en 3 passos (docent → alumne)

1. **Generar/importar el fitxer de casos.** Copia el JSON al panell docent → **Casos personalitzats**
   → **Valida i importa** (o puja el `.json`). Si hi ha errors, el simulador indica el camp exacte.
   Tot cas importat (Trap Case o «Audita la IA») queda **«⏳ Pendent de revisió docent»** (encara que
   el JSON intenti dir `human:`).
2. **Revisar.** Al mateix bloc, clica **«He revisat aquest cas»** (pots indicar les teves inicials o
   el teu identificador; per defecte `docent`). El xip passa a **«✓ Validat docent»**. Si re-importes
   o edites el cas, torna automàticament a pendent.
3. **Exportar el paquet d’aula i compartir-lo.** Botó **«Exportar paquet d’aula (.json)»** (tots els
   casos o només els revisats; si n’hi ha de pendents, t’avisa i al paquet hi consten com a
   pendents). Comparteix el `.json` amb l’alumnat per **Moodle o Classroom**: a les estacions 6
   (Trap Cases) i 7 (Audita la IA), l’alumne clica **«Carregar paquet de l’aula (.json)»** (sense PIN
   docent), el paquet es desa al seu navegador i els casos apareixen amb l’etiqueta del paquet i
   l’estat **«Validat docent»** o **«Pendent de revisió»**.

> Els casos personalitzats es desen **només al navegador** (localStorage): no surten a cap servidor.
> Per esborrar-los: botó **«Esborra els casos personalitzats»** (docent) o **«Neteja el paquet
> carregat»** (alumne).


> **Nota de revisió (v1.3.0):** les revisions que arriben dins un `ClassroomPack` es mostren com a «📄 Revisió declarada al fitxer» (`declared-in-pack`); només el docent, des del seu navegador, atorga «✓ Validat docent» (`human:`). Els casos poden portar `sources` pròpies (`label`, `organism`, `citation`, `url` https) a més de `referenceIds`.
