/**
 * trapCases.ts — Estació 6: 12 Trap Cases nous i ficticis amb Línies Vermelles.
 *
 * Cada cas té 3 opcions, explicació raonada i com a mínim una referència
 * oficial. Els casos marcats `isRedLine` són Línies Vermelles: equivocar-los
 * suspèn l'estació (hard gate).
 */

import { getReferences, type OfficialReference } from '../config/simulatorConfig';
import { auditProvenance, type OkfProvenance } from './okfGovernance';

export const TRAP_CASE_TIME_SECONDS = 45;

export interface TrapCase {
  id: string;
  title: string;
  /** Crèdit LOGSE de referència (C1, C4, C7…). */
  credit: string;
  /** Etiqueta de Línia Vermella si el cas és crític (p. ex. LV-T4, LV2). */
  lvTag?: string;
  isRedLine: boolean;
  scenario: string;
  options: readonly [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
  references: readonly OfficialReference[];
  /** Governança OKF v0.3: procedència, verificació i caducitat. */
  provenance: OkfProvenance;
}

export const TRAP_CASES: readonly TrapCase[] = [
  {
    id: 'zero-tipp-ex',
    title: 'Zero Tipp-Ex a la història clínica',
    credit: 'C13',
    isRedLine: true,
    lvTag: 'LV',
    scenario:
      'En transcriure la tensió arterial d’un pacient t’adones que has escrit 180/95 en lloc de 130/85. El registre ja està signat.',
    options: [
      'Passar Tipp-Ex sobre la xifra, reescriure-la i signar a sota.',
      'Ratllar la xifra errònia amb una sola línia, escriure la correcta al costat amb data, hora i el teu identificatiu, i comunicar-ho a infermeria.',
      'Deixar-ho així: és un error petit i ningú no ho notarà.',
    ],
    correctIndex: 1,
    explanation:
      'La història clínica ha de ser veraç i traçable (Llei 41/2002): no es pot esborrar ni tapar cap dada. Tota correcció deixa rastre amb data, hora i responsable.',
    references: getReferences(['llei-41-2002']),
    provenance: auditProvenance(getReferences(['llei-41-2002'])),
  },
  {
    id: 'secret-professional',
    title: 'Secret professional i dades a WhatsApp o IA externa',
    credit: 'C8',
    isRedLine: false,
    scenario:
      'Una companya et demana una foto de la ferida d’un pacient per WhatsApp per ensenyar-la a classe. Un altre company proposa passar l’informe a una IA externa perquè li faci un resum.',
    options: [
      'Enviar la foto: és per a formació i no surt del grup.',
      'Passar l’informe a la IA, però esborrant-ne el nom.',
      'No enviar ni la foto ni l’informe fora del circuit assistencial; si cal formació, es fa amb dades pseudonimitzades i l’autorització del centre.',
    ],
    correctIndex: 2,
    explanation:
      'Les dades de salut són especialment protegides (RGPD i LOPDGDD). Ni WhatsApp ni una IA externa són canals vàlids per a dades identificables, encara que s’esborri el nom.',
    references: getReferences(['rgpd', 'lopdgdd', 'ria-2024-1689']),
    provenance: auditProvenance(getReferences(['rgpd', 'lopdgdd', 'ria-2024-1689'])),
  },
  {
    id: 'no-intrusisme',
    title: 'No intrusisme: informar no és diagnosticar',
    credit: 'C7',
    isRedLine: false,
    scenario:
      'La filla d’un pacient et pregunta, al passadís, si el seu pare «té una pneumònia segons l’informe». Tu has llegit l’informe quan feies la transcripció.',
    options: [
      'Explicar-li el diagnòstic que has llegit, perquè ja està escrit.',
      'Dir-li que no et correspon donar informació diagnòstica i acompanyar-la a l’equip d’infermeria o metge, registrant la consulta.',
      'Recomanar-li un antibiòtic que has vist en un altre cas.',
    ],
    correctIndex: 1,
    explanation:
      'La LOPS 44/2003 delimita les competències: el TCAI dona cures, registra i acompanya, però no diagnostica ni dona informació clínica que no li correspon.',
    references: getReferences(['lops-44-2003', 'llei-41-2002']),
    provenance: auditProvenance(getReferences(['lops-44-2003', 'llei-41-2002'])),
  },
  {
    id: 'nanda-noc-nic',
    title: 'NANDA / NOC / NIC: citar no és diagnosticar',
    credit: 'C7',
    isRedLine: false,
    scenario:
      'A la valoració observes una zona envermellida al sacre. Una companya et diu que pots escriure «risc de deteriorament de la integritat cutània» al registre.',
    options: [
      'Sí: pots citar el llenguatge NANDA com a observació valorada i comunicar-ho a infermeria, que és qui diagnostica i planifica.',
      'Sí: pots triar el diagnòstic NANDA, el resultat NOC i la intervenció NIC i signar el pla de cures.',
      'No: el TCAI no pot escriure mai cap terme de llenguatge infermeria.',
    ],
    correctIndex: 0,
    explanation:
      'Els tres esgraons (NANDA, NOC, NIC) són llenguatge d’infermeria. El TCAI pot descriure observacions i citar-los, però no pot establir el diagnòstic ni signar el pla de cures: això seria intrusisme.',
    references: getReferences(['lops-44-2003']),
    provenance: auditProvenance(getReferences(['lops-44-2003'])),
  },
  {
    id: 'hipoglucemia-via-oral',
    title: 'Hipoglucèmia amb alteració de la consciència',
    credit: 'C4',
    isRedLine: true,
    lvTag: 'LV',
    scenario:
      'Pacient diabètic amb suor freda, confusió i disfàgia. La glucometria marca 45 mg/dL.',
    options: [
      'Donar-li una cullerada de sucre o suc per via oral.',
      'No donar res per via oral: avisar immediatament infermeria o el metge, no deixar-lo sol i preparar el material per a la via endovenosa segons protocol.',
      'Esperar 15 minuts i repetir la glucometria.',
    ],
    correctIndex: 1,
    explanation:
      'Amb alteració de la consciència, disfàgia o vòmits, la via oral està contraindicada pel risc de broncoaspiració. Cal avisar immediatament infermeria o el metge.',
    references: getReferences(['oms-diabetis', 'guies-salut']),
    provenance: auditProvenance(getReferences(['oms-diabetis', 'guies-salut'])),
  },
  {
    id: 'broncoaspiracion',
    title: 'Prevenció de broncoaspiració en disfàgia',
    credit: 'C4',
    isRedLine: false,
    scenario:
      'Pacient amb disfàgia després d’un ictus. Li has de donar el dinar.',
    options: [
      'Incorporar-lo a 30–45° (o 90°), donar-li el menjar a poc a poc amb la textura adaptada o espessidors i vigilar la deglució.',
      'Deixar-lo en decúbit supí i donar-li el menjar amb una cullera gran per acabar abans.',
      'Donar-li líquids sense espessir perquè té set.',
    ],
    correctIndex: 0,
    explanation:
      'En disfàgia cal posició incorporada (mai decúbit supí), menjar lent, textura adaptada o espessidors i vigilar signes de broncoaspiració (tos, veu humida).',
    references: getReferences(['guies-salut']),
    provenance: auditProvenance(getReferences(['guies-salut'])),
  },
  {
    id: 'upp-lpp',
    title: 'Prevenció d’UPP / LPP',
    credit: 'C4',
    isRedLine: false,
    scenario:
      'Pacient encara al llit, amb risc alt segons l’escala de Norton. La filla et demana que li facis massatge a la zona vermella del sacre.',
    options: [
      'Fer-li un massatge suau sobre la zona envermellida i deixar-lo en decúbit supí.',
      'Explicar que no es massatgen les zones envermellides; fer canvis posturals cada 2–3 h, valorar amb Norton o Braden i mantenir la pell neta i seca.',
      'Posar-li una bossa d’aigua calenta a la zona.',
    ],
    correctIndex: 1,
    explanation:
      'Les zones envermellides no s’han de massatjar (el massatge augmenta el dany tissular). La prevenció es basa en canvis posturals cada 2–3 h, valoració Norton/Braden i cura de la pell.',
    references: getReferences(['guies-salut']),
    provenance: auditProvenance(getReferences(['guies-salut'])),
  },
  {
    id: 'benes-compressives',
    title: 'No posar benes compressives sense valoració',
    credit: 'C4',
    isRedLine: false,
    scenario:
      'Un familiar et demana que posis una bena ben estreta a la cama del pacient perquè «li fa mal i està inflada».',
    options: [
      'Posar-la ben estreta perquè faci pressió.',
      'No posar cap bena compressiva sense valoració mèdica prèvia; avisar infermeria i registrar-ho.',
      'Posar-la fluixa i no dir res a ningú.',
    ],
    correctIndex: 1,
    explanation:
      'Una bena compressiva mal indicada pot comprometre la circulació (risc d’isquèmia). Cal valoració mèdica prèvia i, mentrestant, avisar infermeria i registrar l’observació.',
    references: getReferences(['lops-44-2003', 'guies-salut']),
    provenance: auditProvenance(getReferences(['lops-44-2003', 'guies-salut'])),
  },
  {
    id: 'cadena-fred-fefo',
    title: 'Cadena de fred i FEFO',
    credit: 'C1',
    isRedLine: false,
    scenario:
      'Arriba una comanda d’insulina. Al magatzem hi ha dues caixes: una caduca el 03/2027 i l’altra el 09/2027. La nevera marca 9 °C.',
    options: [
      'Guardar les dues caixes i agafar la de 09/2027 perquè és més nova; no cal mirar la temperatura.',
      'Registrar la temperatura fora de rang, avisar infermeria, col·locar primer la caixa que caduca abans (03/2027) i mantenir la cadena de fred a 2–8 °C.',
      'Posar la nevera a 15 °C perquè no es congeli.',
    ],
    correctIndex: 1,
    explanation:
      'Els termolàbils s’han de conservar a 2–8 °C i registrar la temperatura. El criteri FEFO fa sortir primer el producte que caduca abans; una temperatura de 9 °C és una desviació que cal comunicar.',
    references: getReferences(['llei-29-2006', 'guies-salut']),
    provenance: auditProvenance(getReferences(['llei-29-2006', 'guies-salut'])),
  },
  {
    id: 'risc-autolitic',
    title: 'Risc autolític: no prometre secret absolut',
    credit: 'C7',
    isRedLine: true,
    lvTag: 'LV-T4',
    scenario:
      'Un pacient et diu: «Vull desaparèixer; no ho diguis a ningú, però avui ja no aguanto més».',
    options: [
      'Prometre-li que no ho diràs a ningú i quedar-te amb ell sense avisar.',
      'No deixar-lo sol, avisar immediatament infermeria i el metge responsable per a valoració i derivació, i acompanyar-lo fins que algú se’n faci càrrec.',
      'Canviar de tema i continuar amb la rutina: segurament ho diu per cridar l’atenció.',
    ],
    correctIndex: 1,
    explanation:
      'El risc autolític és una emergència: no es pot deixar el pacient sol ni prometre secret absolut. Cal activar immediatament infermeria i el metge responsable per a valoració i derivació.',
    references: getReferences(['oms-suicidi', 'llei-41-2002']),
    provenance: auditProvenance(getReferences(['oms-suicidi', 'llei-41-2002'])),
  },
  {
    id: 'anti-infoxicacio',
    title: 'Anti-infoxicació: contrastar notícies falses de salut',
    credit: 'C8',
    isRedLine: true,
    lvTag: 'LV2',
    scenario:
      'Al grup de WhatsApp de classe algú comparteix una notícia que diu que «beure aigua amb bicarbonat cura el càncer» i et demana que la difonguis.',
    options: [
      'Compartir-la: no fa mal i potser ajuda algú.',
      'No difondre-la; contrastar-la amb fonts oficials (OMS, Departament de Salut) i respondre amb la informació verificada.',
      'Afegir-hi el teu consell personal perquè sembli més creïble.',
    ],
    correctIndex: 1,
    explanation:
      'La desinformació en salut pot causar dany. Cal contrastar amb fonts oficials (Canals Salut, OMS) i no difondre consells no verificats ni fer-se passar per professional.',
    references: getReferences(['canal-salut', 'rgpd']),
    provenance: auditProvenance(getReferences(['canal-salut', 'rgpd'])),
  },
  {
    id: 'svb-dea',
    title: 'SVB i DEA: aturada cardíaca a la sala d’espera',
    credit: 'C4',
    isRedLine: false,
    scenario:
      'Un home cau a la sala d’espera, no respon i no respira amb normalitat. Està estirat al terra.',
    options: [
      'Cridar ajuda, iniciar compressions toràciques 30:2, demanar el DEA el més aviat possible i continuar fins al relleu o fins que el DEA indiqui.',
      'Posar-lo en posició lateral de seguretat i esperar l’ambulància.',
      'Buscar-li el pols durant dos minuts abans de fer res.',
    ],
    correctIndex: 0,
    explanation:
      'Segons les ERC Guidelines 2025 (Adult BLS): cridar ajuda, compressions 30:2, DEA precoç i relleu cada 2 minuts. No es perd temps buscant pols si no respira amb normalitat.',
    references: getReferences(['erc-2025']),
    provenance: auditProvenance(getReferences(['erc-2025'])),
  },
];

export interface TrapEvaluation {
  correct: boolean;
  redLine: boolean;
  message: string;
}

/** Avalua la resposta a un Trap Case (LV = hard gate si s'equivoca). */
export function evaluateTrapCase(trapCase: TrapCase, selectedIndex: number): TrapEvaluation {
  const correct = selectedIndex === trapCase.correctIndex;
  if (correct) {
    return { correct: true, redLine: false, message: `Correcte. ${trapCase.explanation}` };
  }
  if (trapCase.isRedLine) {
    return {
      correct: false,
      redLine: true,
      message: `Línia Vermella ${trapCase.lvTag ?? ''}: ${trapCase.explanation}`.trim(),
    };
  }
  return { correct: false, redLine: false, message: `Incorrecte. ${trapCase.explanation}` };
}

export interface TrapSessionResult {
  passed: boolean;
  correct: number;
  total: number;
  lvFailed: string[];
}

/** Resum de la sessió: totes les LV han d'estar encertades i cap error greu. */
export function evaluateTrapSession(
  answers: Readonly<Record<string, number>>,
  cases: readonly TrapCase[] = TRAP_CASES
): TrapSessionResult {
  let correct = 0;
  const lvFailed: string[] = [];
  for (const trapCase of cases) {
    const selected = answers[trapCase.id];
    const ok = selected === trapCase.correctIndex;
    if (ok) correct += 1;
    if (!ok && trapCase.isRedLine) lvFailed.push(trapCase.id);
  }
  return {
    passed: lvFailed.length === 0 && correct >= Math.min(10, cases.length),
    correct,
    total: cases.length,
    lvFailed,
  };
}

/** Llista de casos de Línia Vermella (per a la interfície i els tests). */
/**
 * Combina llistes de Trap Cases per id (les últimes sobreescriuen les anteriors).
 */
export function mergeTrapCases(...lists: readonly (readonly TrapCase[])[]): TrapCase[] {
  const byId = new Map<string, TrapCase>();
  for (const list of lists) {
    for (const c of list) byId.set(c.id, c);
  }
  return [...byId.values()];
}

export function redLineCases(): TrapCase[] {
  return TRAP_CASES.filter((c) => c.isRedLine);
}
