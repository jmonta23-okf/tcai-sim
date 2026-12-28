/**
 * ppeIsolation.ts — Estació 2: higiene de mans (OMS), EPIs i aïllaments.
 *
 * Línia Vermella: retirar la mascareta abans que els guants contaminats
 * (autocontaminació en un aïllament) suspèn l'estació.
 */

export interface HandMomentQuestion {
  id: string;
  text: string;
  isMoment: boolean;
  explanation: string;
}

/** 8 situacions: 5 són els moments de l'OMS i 3 no ho són. */
export const HAND_MOMENT_QUESTIONS: readonly HandMomentQuestion[] = [
  {
    id: 'm1',
    text: 'Abans de tocar el pacient.',
    isMoment: true,
    explanation: 'Moment 1 de l’OMS: abans de tocar el pacient.',
  },
  {
    id: 'm2',
    text: 'Abans de fer una tasca asèptica (p. ex. una cura).',
    isMoment: true,
    explanation: 'Moment 2 de l’OMS: abans d’una tasca asèptica.',
  },
  {
    id: 'm3',
    text: 'Després del risc d’exposició a fluids corporals.',
    isMoment: true,
    explanation: 'Moment 3 de l’OMS: després del risc d’exposició a fluids.',
  },
  {
    id: 'm4',
    text: 'Després de tocar el pacient.',
    isMoment: true,
    explanation: 'Moment 4 de l’OMS: després de tocar el pacient.',
  },
  {
    id: 'm5',
    text: 'Després de tocar l’entorn del pacient (llit, barana, taula).',
    isMoment: true,
    explanation: 'Moment 5 de l’OMS: després de tocar l’entorn del pacient.',
  },
  {
    id: 'x1',
    text: 'Només abans d’entrar a l’habitació, un sol cop al torn.',
    isMoment: false,
    explanation: 'No és cap moment de l’OMS: la higiene de mans es fa abans i després de cada contacte o tasca.',
  },
  {
    id: 'x2',
    text: 'Després de treure’s els guants, només si es veuen brutes.',
    isMoment: false,
    explanation: 'No és cap moment de l’OMS: després de treure’s els guants sempre cal higiene de mans.',
  },
  {
    id: 'x3',
    text: 'Abans de servir el menjar, si no s’ha tocat el pacient.',
    isMoment: false,
    explanation: 'No és cap dels 5 moments de l’OMS (seria una bona pràctica d’higiene alimentària, no un moment OMS).',
  },
];

export interface HandMomentsResult {
  passed: boolean;
  selectedCorrect: number;
  missing: string[];
  wrongSelected: string[];
}

/** Avalua la selecció de moments de l'OMS (cal encertar exactament els 5). */
export function evaluateHandMoments(selectedIds: readonly string[]): HandMomentsResult {
  const selected = new Set(selectedIds);
  const missing = HAND_MOMENT_QUESTIONS.filter((q) => q.isMoment && !selected.has(q.id)).map(
    (q) => q.id
  );
  const wrongSelected = HAND_MOMENT_QUESTIONS.filter(
    (q) => !q.isMoment && selected.has(q.id)
  ).map((q) => q.id);
  const selectedCorrect = HAND_MOMENT_QUESTIONS.filter(
    (q) => q.isMoment && selected.has(q.id)
  ).length;
  return {
    passed: missing.length === 0 && wrongSelected.length === 0,
    selectedCorrect,
    missing,
    wrongSelected,
  };
}

export type PpeStepId = 'bata' | 'mascareta' | 'ulleres' | 'guants';

export const PPE_STEP_LABELS: Record<PpeStepId, string> = {
  bata: 'Bata',
  mascareta: 'Mascareta',
  ulleres: 'Protecció ocular',
  guants: 'Guants',
};

/** Ordre de col·locació (donning): bata → mascareta → ulleres → guants. */
export const DONNING_ORDER: readonly PpeStepId[] = ['bata', 'mascareta', 'ulleres', 'guants'];

/** Ordre de retirada segura (doffing): guants → bata → ulleres → mascareta. */
export const DOFFING_ORDER: readonly PpeStepId[] = ['guants', 'bata', 'ulleres', 'mascareta'];

export interface PpeEvaluation {
  passed: boolean;
  redLine: boolean;
  message: string;
}

/** Avalua una seqüència d'EPI (col·locació o retirada). */
export function evaluatePpeSequence(
  kind: 'donning' | 'doffing',
  sequence: readonly PpeStepId[]
): PpeEvaluation {
  const expected = kind === 'donning' ? DONNING_ORDER : DOFFING_ORDER;
  const stepName = kind === 'donning' ? 'col·locació' : 'retirada';

  if (kind === 'doffing') {
    const maskIndex = sequence.indexOf('mascareta');
    const glovesIndex = sequence.indexOf('guants');
    if (maskIndex >= 0 && glovesIndex >= 0 && maskIndex < glovesIndex) {
      return {
        passed: false,
        redLine: true,
        message:
          'Línia Vermella: has retirat la mascareta abans que els guants contaminats. ' +
          'La retirada segura comença sempre pels guants (guants → bata → ulleres → mascareta) per evitar l’autocontaminació.',
      };
    }
  }

  const exact =
    sequence.length === expected.length && expected.every((step, i) => sequence[i] === step);
  if (exact) {
    return {
      passed: true,
      redLine: false,
      message:
        kind === 'donning'
          ? 'Seqüència de col·locació correcta: bata → mascareta → protecció ocular → guants.'
          : 'Retirada segura correcta: guants → bata → protecció ocular → mascareta, amb higiene de mans al final.',
    };
  }
  return {
    passed: false,
    redLine: false,
    message: `Seqüència de ${stepName} incorrecta. Ordena de nou els quatre elements.`,
  };
}

export type IsolationType = 'estandard' | 'contacte' | 'gotes' | 'aeri';

export const ISOLATION_LABELS: Record<IsolationType, string> = {
  estandard: 'Precaucions estàndard',
  contacte: 'Aïllament de contacte',
  gotes: 'Aïllament de gotes',
  aeri: 'Aïllament aeri',
};

export interface IsolationScenario {
  id: string;
  title: string;
  description: string;
  answer: IsolationType;
  explanation: string;
}

export const ISOLATION_SCENARIOS: readonly IsolationScenario[] = [
  {
    id: 'cdiff',
    title: 'Diarrea per Clostridioides difficile',
    description:
      'Pacient amb diarrea líquida i cultiu positiu per C. difficile. Cal guants i bata a l’habitació i rentat de mans amb aigua i sabó.',
    answer: 'contacte',
    explanation:
      'C. difficile es transmet per contacte (espores). Cal aïllament de contacte i sabó (l’alcohol no elimina les espores).',
  },
  {
    id: 'grip',
    title: 'Grip / COVID-19',
    description:
      'Pacient amb febre, tos i test positiu de grip A. Transmissió per gotes grans en parlar o tossir.',
    answer: 'gotes',
    explanation: 'Grip i COVID-19 requereixen aïllament de gotes (mascareta quirúrgica) i precaucions de contacte segons el centre.',
  },
  {
    id: 'tb',
    title: 'Tuberculosi pulmonar activa',
    description:
      'Pacient amb bacil·loscòpia positiva i cavitació. Transmissió per partícules en aerosol que queden suspeses a l’aire.',
    answer: 'aeri',
    explanation:
      'Tuberculosi pulmonar activa: aïllament aeri amb mascareta FFP2, habitació amb pressió negativa i ventilació adequada.',
  },
  {
    id: 'sarm',
    title: 'Colonització per SARM',
    description:
      'Pacient colonitzat per Staphylococcus aureus resistent a meticil·lina a la pell i la fossa nasal, sense infecció activa.',
    answer: 'contacte',
    explanation: 'SARM es transmet per contacte: guants i bata a l’habitació i higiene de mans.',
  },
];

export interface IsolationEvaluation {
  correct: boolean;
  message: string;
}

export function evaluateIsolation(scenario: IsolationScenario, answer: IsolationType): IsolationEvaluation {
  if (scenario.answer === answer) {
    return { correct: true, message: `Correcte: ${scenario.explanation}` };
  }
  return {
    correct: false,
    message: `No és la precaució adequada: correspon ${ISOLATION_LABELS[scenario.answer]}. ${scenario.explanation}`,
  };
}
