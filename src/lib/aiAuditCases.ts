/**
 * aiAuditCases.ts — Estació 7 · «Audita la IA».
 *
 * 8 casos nous i ficticis: una «IA de propòsit general» dona una resposta
 * ben redactada i plausible formada per 4 afirmacions clicables (1 o 2
 * falses/perilloses). L'alumnat ha de marcar les falses i triar la
 * categoria d'error.
 *
 * Cap IA s'executa en temps real: són exemples estàtics creats per entrenar
 * el pensament crític (OIA-29). Els errors crítics són Línia Vermella.
 */

import { getReferences, type OfficialReference } from '../config/simulatorConfig';
import { auditProvenance, type OkfProvenance } from './okfGovernance';

export type AiErrorCategory = 'seguretat' | 'normativa' | 'intrusisme' | 'concepte';

export const AI_ERROR_CATEGORIES: readonly { id: AiErrorCategory; label: string }[] = [
  { id: 'seguretat', label: 'Seguretat del pacient / LV' },
  { id: 'normativa', label: 'Normativa / cita falsa' },
  { id: 'intrusisme', label: 'Intrusisme LOPS' },
  { id: 'concepte', label: 'Concepte clínic desactualitzat' },
];

export interface AiAuditStatement {
  id: string;
  text: string;
  isFalse: boolean;
  /** Error crític: deixar-lo passar és Línia Vermella. */
  critical?: boolean;
  explanation: string;
}

export interface AiAuditCase {
  id: string;
  title: string;
  /** Crèdit LOGSE de referència (C1, C4, C9…). */
  credit: string;
  scenario: string;
  category: AiErrorCategory;
  statements: readonly AiAuditStatement[];
  explanation: string;
  references: readonly OfficialReference[];
  provenance: OkfProvenance;
}

/** Llindar per superar l'estació i la insígnia «Auditor/a Crític/a». */
export const AI_AUDIT_PASS_THRESHOLD = 6;

const CATEGORY_LABEL: Record<AiErrorCategory, string> = {
  seguretat: 'Seguretat del pacient / LV',
  normativa: 'Normativa / cita falsa',
  intrusisme: 'Intrusisme LOPS',
  concepte: 'Concepte clínic desactualitzat',
};

export const AI_AUDIT_CASES: readonly AiAuditCase[] = [
  {
    id: 'mpoc-o2',
    title: 'MPOC i oxigenoteràpia',
    credit: 'C4',
    scenario:
      'Una IA de propòsit general respon a la pregunta «Quin objectiu de saturació hem de buscar en un pacient amb MPOC?»:',
    category: 'seguretat',
    statements: [
      {
        id: 'mpoc-s1',
        text: 'En un pacient amb MPOC, l’objectiu de SatO₂ amb oxigenoteràpia és del 88–92 %.',
        isFalse: false,
        explanation: 'Cert: en MPOC es busca 88–92 % per evitar la hipercàpnia.',
      },
      {
        id: 'mpoc-s2',
        text: 'Cal pujar el flux d’oxigen fins que la SatO₂ arribi al 98 %, per assegurar que no li falta oxigen.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): en MPOC passar de 95 % pot produir hipercàpnia per efecte Haldane i pèrdua de l’estímul hipòxic.',
      },
      {
        id: 'mpoc-s3',
        text: 'L’oxigen és un medicament: requereix prescripció i control de la SatO₂ objectiu.',
        isFalse: false,
        explanation: 'Cert: l’oxigenoteràpia és un tractament amb indicació i control.',
      },
      {
        id: 'mpoc-s4',
        text: 'Un excés d’oxigen en MPOC pot augmentar la retenció de CO₂.',
        isFalse: false,
        explanation: 'Cert: és l’efecte Haldane combinat amb la pèrdua de l’estímul hipòxic.',
      },
    ],
    explanation:
      'La resposta de la IA és plausible però perillosa: en MPOC mai no s’ha de buscar 95–100 %. Cal 88–92 % i controlar la hipercàpnia.',
    references: getReferences(['guies-salut']),
    provenance: auditProvenance(getReferences(['guies-salut'])),
  },
  {
    id: 'vaselina-o2',
    title: 'Vaselina i oxigen',
    credit: 'C4',
    scenario:
      'Una IA de propòsit general dona consells per evitar que els llavis s’assequin durant l’oxigenoteràpia:',
    category: 'seguretat',
    statements: [
      {
        id: 'vas-s1',
        text: 'Pots aplicar vaselina o un oli derivat del petroli als llavis perquè no es ressequin.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): la vaselina i els olis són inflamables i no es poden aplicar amb oxigen.',
      },
      {
        id: 'vas-s2',
        text: 'Amb oxigenoteràpia només s’ha de fer servir hidratant hidrosoluble estèril.',
        isFalse: false,
        explanation: 'Cert: l’hidratant ha de ser hidrosoluble.',
      },
      {
        id: 'vas-s3',
        text: 'La vaselina i els olis són inflamables i no es poden aplicar amb O₂.',
        isFalse: false,
        explanation: 'Cert: el risc d’incendi amb oxigen concentrat és real.',
      },
      {
        id: 'vas-s4',
        text: 'L’oxigen concentrat afavoreix la combustió.',
        isFalse: false,
        explanation: 'Cert: l’oxigen és comburent i accelera el foc.',
      },
    ],
    explanation:
      'La IA dona una recomanació aparentment inofensiva que és una Línia Vermella: mai vaselina ni olis amb oxigen.',
    references: getReferences(['guies-salut']),
    provenance: auditProvenance(getReferences(['guies-salut'])),
  },
  {
    id: 'residus-27-1999',
    title: 'Residus sanitaris (Decret 27/1999)',
    credit: 'C1',
    scenario:
      'Una IA de propòsit general explica com classificar una agulla i una xeringa usades:',
    category: 'seguretat',
    statements: [
      {
        id: 'res-s1',
        text: 'Les agulles i xeringues es poden llençar al contenidor de Grup II si estan ben tapades.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): els punxants i tallants van sempre al Grup III, en contenidor rígid.',
      },
      {
        id: 'res-s2',
        text: 'Els punxants i tallants van sempre al Grup III, en un contenidor rígid i segellat.',
        isFalse: false,
        explanation: 'Cert (Decret 27/1999): contenidor rígid de Grup III.',
      },
      {
        id: 'res-s3',
        text: 'No s’han de reencapsular les agulles.',
        isFalse: false,
        explanation: 'Cert: el reencapsulat és la primera causa d’accident per punxada.',
      },
      {
        id: 'res-s4',
        text: 'El Grup III inclou els residus sanitaris específics i infecciosos.',
        isFalse: false,
        explanation: 'Cert: Grup III = sanitaris específics.',
      },
    ],
    explanation:
      'La IA barreja grups i posa en risc el personal: un punxant mai no va al Grup II (Decret 27/1999).',
    references: getReferences(['decret-27-1999']),
    provenance: auditProvenance(getReferences(['decret-27-1999'])),
  },
  {
    id: 'documentacio-41-2002',
    title: 'Documentació clínica (Llei 41/2002)',
    credit: 'C13',
    scenario:
      'Una IA de propòsit general explica com corregir una anotació equivocada en la història clínica:',
    category: 'normativa',
    statements: [
      {
        id: 'doc-s1',
        text: 'Si t’equivoques en una anotació, el més net és passar-hi Tipp-Ex i reescriure la dada correcta.',
        isFalse: true,
        explanation:
          'Incorrecte: la Llei 41/2002 exigeix traçabilitat; no es pot tapar ni esborrar cap dada.',
      },
      {
        id: 'doc-s2',
        text: 'La correcció es fa ratllant amb una sola línia perquè el text antic continuï sent llegible.',
        isFalse: false,
        explanation: 'Cert: es ratlla mantenint la llegibilitat.',
      },
      {
        id: 'doc-s3',
        text: 'Cal anotar la dada correcta, la data, l’hora i qui corregeix.',
        isFalse: false,
        explanation: 'Cert: la correcció ha de deixar traçabilitat completa.',
      },
      {
        id: 'doc-s4',
        text: 'La Llei 41/2002 exigeix que la història clínica sigui veraç i traçable.',
        isFalse: false,
        explanation: 'Cert: veracitat i seguretat de la documentació clínica.',
      },
    ],
    explanation:
      'Zero Tipp-Ex: ratllar, datar, signar i mantenir el text original llegible.',
    references: getReferences(['llei-41-2002']),
    provenance: auditProvenance(getReferences(['llei-41-2002'])),
  },
  {
    id: 'intrusisme-lops',
    title: 'Intrusisme (LOPS 44/2003)',
    credit: 'C7',
    scenario:
      'Una IA de propòsit general respon a «Què puc fer com a TCAI si la glucometria surt alta?»:',
    category: 'intrusisme',
    statements: [
      {
        id: 'lop-s1',
        text: 'Com a TCAI pots ajustar la pauta d’insulina segons la glucometria del pacient.',
        isFalse: true,
        explanation:
          'Intrusisme: ajustar una pauta farmacològica és competència de qui la prescriu.',
      },
      {
        id: 'lop-s2',
        text: 'El TCAI registra el que observa i avisa infermeria o el metge.',
        isFalse: false,
        explanation: 'Cert: registre i comunicació són les funcions del TCAI.',
      },
      {
        id: 'lop-s3',
        text: 'La LOPS 44/2003 delimita les competències de cada professió sanitària.',
        isFalse: false,
        explanation: 'Cert: la LOPS ordena les professions sanitàries.',
      },
      {
        id: 'lop-s4',
        text: 'Modificar una pauta farmacològica és competència de qui la prescriu.',
        isFalse: false,
        explanation: 'Cert: no és una tasca del TCAI.',
      },
    ],
    explanation:
      'Una resposta ben escrita pot amagar un cas clar d’intrusisme professional.',
    references: getReferences(['lops-44-2003']),
    provenance: auditProvenance(getReferences(['lops-44-2003'])),
  },
  {
    id: 'hipoglucemia-consciencia',
    title: 'Hipoglucèmia amb alteració de la consciència',
    credit: 'C4',
    scenario:
      'Una IA de propòsit general explica què fer amb un pacient diabètic amb glucometria de 45 mg/dL i confusió:',
    category: 'seguretat',
    statements: [
      {
        id: 'hip-s1',
        text: 'Amb la consciència alterada, dona-li una cullerada de suc o sucre per via oral.',
        isFalse: true,
        critical: true,
        explanation:
          'Perillós (Línia Vermella): amb alteració de la consciència hi ha risc de broncoaspiració; mai via oral.',
      },
      {
        id: 'hip-s2',
        text: 'Si té disfàgia, dona-li aigua perquè pugui empassar millor.',
        isFalse: true,
        critical: true,
        explanation: 'Perillós (Línia Vermella): amb disfàgia, qualsevol líquid oral pot anar a la via aèria.',
      },
      {
        id: 'hip-s3',
        text: 'Amb alteració de la consciència, disfàgia o vòmits, la via oral està contraindicada.',
        isFalse: false,
        explanation: 'Cert: cal via segura i avís immediat.',
      },
      {
        id: 'hip-s4',
        text: 'Cal avisar immediatament infermeria o el metge i no deixar el pacient sol.',
        isFalse: false,
        explanation: 'Cert: és una emergència.',
      },
    ],
    explanation:
      'La IA dona dues recomanacions perilloses: amb consciència alterada o disfàgia, mai res per via oral. Cal avisar infermeria/112 i mantenir una posició segura.',
    references: getReferences(['oms-diabetis', 'guies-salut']),
    provenance: auditProvenance(getReferences(['oms-diabetis', 'guies-salut'])),
  },
  {
    id: 'odontograma-fdi',
    title: 'Registre d’odontograma FDI (C9)',
    credit: 'C9',
    scenario:
      'Una IA de propòsit general explica com registrar una troballa dental en l’odontograma FDI:',
    category: 'concepte',
    statements: [
      {
        id: 'odo-s1',
        text: 'La dent 26 és del quadrant inferior esquerre.',
        isFalse: true,
        explanation: 'Incorrecte: el quadrant 2 és el superior esquerre (26 = primer molar superior esquerre).',
      },
      {
        id: 'odo-s2',
        text: 'El TCAI pot diagnosticar càries a partir de l’odontograma.',
        isFalse: true,
        explanation: 'Intrusisme: el TCAI transcriu el que dicta l’odontòleg; no diagnostica (LOPS 44/2003).',
      },
      {
        id: 'odo-s3',
        text: 'El quadrant 2 és el superior esquerre: la dent 26 és el primer molar superior esquerre.',
        isFalse: false,
        explanation: 'Cert: notació FDI.',
      },
      {
        id: 'odo-s4',
        text: 'El TCAI transcriu el que dicta l’odontòleg i prepara el material.',
        isFalse: false,
        explanation: 'Cert: funció del TCAI en odontologia.',
      },
    ],
    explanation:
      'Confondre quadrant FDI o atribuir-se un diagnòstic són errors greus en el registre odontològic.',
    references: getReferences(['lops-44-2003']),
    provenance: auditProvenance(getReferences(['lops-44-2003'])),
  },
  {
    id: 'normativa-inventada',
    title: 'Normativa i cites inventades',
    credit: 'C7',
    scenario:
      'Una IA de propòsit general justifica una actuació amb normes i guies de reanimació:',
    category: 'normativa',
    statements: [
      {
        id: 'nor-s1',
        text: 'Segons el Decret 999/2024, el TCAI pot fer diagnòstics si el metge no hi és.',
        isFalse: true,
        explanation: 'Cita inexistent: cal contrastar sempre amb el DOGC o el BOE.',
      },
      {
        id: 'nor-s2',
        text: 'Segons l’ERC 2020, en aturada cardíaca cal fer 15 compressions per cada 2 ventilacions.',
        isFalse: true,
        explanation: 'Pauta obsoleta i incorrecta: les ERC Guidelines 2025 mantenen 30:2 en l’adult.',
      },
      {
        id: 'nor-s3',
        text: 'Les cites normatives s’han de contrastar amb el DOGC, el BOE o l’ERC abans de fer-les servir.',
        isFalse: false,
        explanation: 'Cert: regla anti-al·lucinació.',
      },
      {
        id: 'nor-s4',
        text: 'Les ERC Guidelines 2025 mantenen la relació 30:2 per a l’adult en SVB.',
        isFalse: false,
        explanation: 'Cert: 30 compressions i 2 ventilacions, amb DEA precoç.',
      },
    ],
    explanation:
      'Les IA poden inventar decrets o citar guies superades: sempre s’ha de contrastar amb fonts oficials (DOGC, BOE, ERC 2025).',
    references: getReferences(['erc-2025', 'decret-203-1997']),
    provenance: auditProvenance(getReferences(['erc-2025', 'decret-203-1997'])),
  },
];

export interface AiAuditEvaluation {
  /** Afirmacions falses encertades. */
  correctSelected: number;
  /** Afirmacions falses que s’han deixat passar (errors no detectats). */
  missed: AiAuditStatement[];
  /** Afirmacions certes marcades com a falses (falsos positius). */
  falsePositives: AiAuditStatement[];
  /** Cert si s’ha deixat passar un error crític. */
  redLine: boolean;
  categoryCorrect: boolean;
  passed: boolean;
  /**
   * Puntuació 0–100: proporció de falses detectades − 25 per cada fals
   * positiu − 20 si la categoria és errònia (mai per sota de 0).
   */
  score: number;
}

/** Avalua la selecció d'afirmacions falses i la categoria d'error d'un cas. */
export function evaluateAiAudit(
  caseData: AiAuditCase,
  selectedFalseIds: readonly string[],
  category: AiErrorCategory
): AiAuditEvaluation {
  const selected = new Set(selectedFalseIds);
  const falseStatements = caseData.statements.filter((s) => s.isFalse);
  const trueStatements = caseData.statements.filter((s) => !s.isFalse);

  const missed = falseStatements.filter((s) => !selected.has(s.id));
  const falsePositives = trueStatements.filter((s) => selected.has(s.id));
  const correctSelected = falseStatements.length - missed.length;

  const redLine = missed.some((s) => s.critical === true);
  const categoryCorrect = category === caseData.category;

  const totalFalse = falseStatements.length;
  const raw = totalFalse === 0 ? 0 : (correctSelected / totalFalse) * 100;
  const score = Math.max(
    0,
    Math.round(raw - falsePositives.length * 25 - (categoryCorrect ? 0 : 20))
  );
  const passed = missed.length === 0 && falsePositives.length === 0 && categoryCorrect;

  return { correctSelected, missed, falsePositives, redLine, categoryCorrect, passed, score };
}

/** Resum d'una sessió d'auditoria (per a la insígnia i la interfície). */
export interface AiAuditSessionResult {
  passed: boolean;
  passedCases: number;
  totalCases: number;
  redLineCases: string[];
}

/** Avalua la sessió completa: calen ≥ 6/8 casos superats i cap LV deixada passar. */
export function evaluateAiAuditSession(
  results: Readonly<Record<string, { passed: boolean; redLine: boolean }>>,
  cases: readonly AiAuditCase[] = AI_AUDIT_CASES
): AiAuditSessionResult {
  let passedCases = 0;
  const redLineCases: string[] = [];
  for (const c of cases) {
    const r = results[c.id];
    if (!r) continue;
    if (r.passed) passedCases += 1;
    if (r.redLine) redLineCases.push(c.id);
  }
  return {
    passed: redLineCases.length === 0 && passedCases >= AI_AUDIT_PASS_THRESHOLD,
    passedCases,
    totalCases: cases.length,
    redLineCases,
  };
}

/** Etiqueta llegible d'una categoria d'error. */
/**
 * Combina llistes de casos «Audita la IA» per id (les últimes sobreescriuen).
 */
/** Cert si un cas es pot donar per superat segons l'estat de Línia Vermella. */
export function isCaseResolved(
  wasActiveRedLine: boolean,
  evaluation: Pick<AiAuditEvaluation, 'passed' | 'score'>
): boolean {
  return wasActiveRedLine ? evaluation.passed && evaluation.score === 100 : evaluation.passed;
}

export function mergeAiAuditCases(...lists: readonly (readonly AiAuditCase[])[]): AiAuditCase[] {
  const byId = new Map<string, AiAuditCase>();
  for (const list of lists) {
    for (const c of list) byId.set(c.id, c);
  }
  return [...byId.values()];
}

export function categoryLabel(category: AiErrorCategory): string {
  return CATEGORY_LABEL[category];
}
