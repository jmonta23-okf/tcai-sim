/**
 * sterilization.ts — Estació 4: classificació de Spaulding, cadena
 * d'esterilització i controls físics, químics i biològics.
 */

export type SpauldingClass = 'critic' | 'semicritic' | 'nocritic';

export const SPAULDING_LABELS: Record<SpauldingClass, string> = {
  critic: 'Crític',
  semicritic: 'Semicrític',
  nocritic: 'No crític',
};

export interface Instrument {
  id: string;
  name: string;
  classification: SpauldingClass;
  /** Nivell mínim de processament. */
  method: string;
  explanation: string;
}

export const INSTRUMENTS: readonly Instrument[] = [
  {
    id: 'pinces-cirurgia',
    name: 'Pinces de cirurgia (hemostàtiques)',
    classification: 'critic',
    method: 'Esterilització',
    explanation: 'Entra en teixit estèril o cavitat: crític → esterilització.',
  },
  {
    id: 'fillets-dental',
    name: 'Fòrceps dental',
    classification: 'critic',
    method: 'Esterilització',
    explanation: 'Contacte amb mucosa oral i teixit: crític → esterilització.',
  },
  {
    id: 'sonda-dental',
    name: 'Sonda exploradora dental',
    classification: 'critic',
    method: 'Esterilització',
    explanation: 'Instrument d’odontologia que pot tocar teixit i sang: crític → esterilització.',
  },
  {
    id: 'xeringa',
    name: 'Xeringa per a punció',
    classification: 'critic',
    method: 'Esterilització',
    explanation: 'Travessa la pell i arriba a teixit estèril: crític → esterilització.',
  },
  {
    id: 'endoscopi',
    name: 'Endoscopi flexible',
    classification: 'semicritic',
    method: 'DAN (desinfecció d’alt nivell)',
    explanation: 'Contacte amb mucoses però no amb teixit estèril: semicrític → DAN.',
  },
  {
    id: 'termometre-rectal',
    name: 'Termòmetre rectal',
    classification: 'semicritic',
    method: 'DAN',
    explanation: 'Contacte amb mucosa: semicrític → DAN.',
  },
  {
    id: 'llengua-depressor',
    name: 'Espàtula de llengua (depressor)',
    classification: 'semicritic',
    method: 'Esterilització o DAN segons el material',
    explanation: 'Contacte amb mucosa oral: semicrític → esterilització (d’un sol ús o reutilitzable) o DAN.',
  },
  {
    id: 'laringoscopi',
    name: 'Pala de laringoscopi',
    classification: 'semicritic',
    method: 'DAN',
    explanation: 'Contacte amb mucosa orofaríngia: semicrític → DAN.',
  },
  {
    id: 'estetoscopi',
    name: 'Estetoscopi',
    classification: 'nocritic',
    method: 'Desinfecció baixa o mitjana',
    explanation: 'Contacte només amb pell intacta: no crític → desinfecció baixa-mitjana.',
  },
  {
    id: 'bascula',
    name: 'Bàscula',
    classification: 'nocritic',
    method: 'Desinfecció baixa o mitjana',
    explanation: 'Contacte amb pell intacta: no crític → desinfecció baixa-mitjana.',
  },
  {
    id: 'llitera',
    name: 'Superfície de la llitera',
    classification: 'nocritic',
    method: 'Desinfecció baixa o mitjana',
    explanation: 'Superfície en contacte amb pell intacta: no crític → desinfecció baixa-mitjana.',
  },
  {
    id: 'cateter-urinaris',
    name: 'Catèter urinari',
    classification: 'critic',
    method: 'Esterilització',
    explanation: 'Entra en via urinària estèril: crític → esterilització.',
  },
];

export interface SpauldingEvaluation {
  correct: boolean;
  message: string;
}

export function evaluateSpaulding(instrument: Instrument, answer: SpauldingClass): SpauldingEvaluation {
  if (instrument.classification === answer) {
    return {
      correct: true,
      message: `Correcte: ${SPAULDING_LABELS[answer]} → ${instrument.method}.`,
    };
  }
  return {
    correct: false,
    message: `No és ${SPAULDING_LABELS[answer]}: correspon ${SPAULDING_LABELS[instrument.classification]} → ${instrument.method}. ${instrument.explanation}`,
  };
}

export interface ChainStep {
  id: string;
  label: string;
  description: string;
}

/** Cadena d'esterilització en ordre correcte (6 passos). */
export const STERILIZATION_CHAIN: readonly ChainStep[] = [
  {
    id: 'neteja',
    label: 'Neteja i desinfecció prèvia',
    description: 'Retirar la matèria orgànica amb detergent enzimàtic i desinfectar abans de manipular.',
  },
  {
    id: 'esbandit',
    label: 'Esbandit i assecat',
    description: 'Esbandir amb aigua i assecar completament: l’aigua residual pot protegir els microorganismes.',
  },
  {
    id: 'inspeccio',
    label: 'Inspecció',
    description: 'Revisar que l’instrument és net, íntegre i funcional abans d’empaquetar.',
  },
  {
    id: 'empaquetat',
    label: 'Empaquetat',
    description: 'Emballar amb el material adequat i indicar data i número de cicle.',
  },
  {
    id: 'autoclau',
    label: 'Autoclau i registre',
    description: 'Esterilitzar amb vapor a pressió i registrar cada cicle amb els seus controls.',
  },
  {
    id: 'emmagatzematge',
    label: 'Emmagatzematge',
    description: 'Guardar en lloc sec i net, respectant la caducitat de l’esterilitat i el principi FEFO.',
  },
];

export interface ChainEvaluation {
  passed: boolean;
  correctPositions: number;
  message: string;
}

export function evaluateChain(order: readonly string[]): ChainEvaluation {
  const expected = STERILIZATION_CHAIN.map((s) => s.id);
  if (order.length !== expected.length) {
    return {
      passed: false,
      correctPositions: 0,
      message: `Cal ordenar els ${expected.length} passos de la cadena.`,
    };
  }
  let correctPositions = 0;
  expected.forEach((id, i) => {
    if (order[i] === id) correctPositions += 1;
  });
  return {
    passed: correctPositions === expected.length,
    correctPositions,
    message:
      correctPositions === expected.length
        ? 'Cadena correcta: neteja → esbandit i assecat → inspecció → empaquetat → autoclau i registre → emmagatzematge.'
        : `Hi ha ${correctPositions} de ${expected.length} passos a la posició correcta.`,
  };
}

export type ControlType = 'fisic' | 'quimic' | 'biologic';

export interface ControlInfo {
  id: ControlType;
  label: string;
  validates: string;
  explanation: string;
}

export const CONTROLS: readonly ControlInfo[] = [
  {
    id: 'fisic',
    label: 'Control físic',
    validates: 'temperatura, pressió i temps del cicle',
    explanation: 'Es llegeixen els paràmetres de l’autoclau (manòmetre, temperatura, gràfic del cicle).',
  },
  {
    id: 'quimic',
    label: 'Control químic',
    validates: 'canvi de color d’un indicador (integrat o extern)',
    explanation: 'L’indicador químic canvia de color quan ha arribat a les condicions del cicle; no valida la mort microbiana.',
  },
  {
    id: 'biologic',
    label: 'Control biològic',
    validates: 'mort d’espores (prova d’esterilitat del procés)',
    explanation: 'S’usa una preparació d’espores (p. ex. Geobacillus stearothermophilus): si no creixen, el cicle ha estat letal.',
  },
];

export interface ControlEvaluation {
  passed: boolean;
  correct: number;
  total: number;
  message: string;
}

/** Avalua l'assignació de cada descripció al tipus de control (mapa controlId → descripció). */
export function evaluateControls(assignment: Readonly<Record<ControlType, string>>): ControlEvaluation {
  let correct = 0;
  for (const control of CONTROLS) {
    if (assignment[control.id] === control.validates) correct += 1;
  }
  return {
    passed: correct === CONTROLS.length,
    correct,
    total: CONTROLS.length,
    message:
      correct === CONTROLS.length
        ? 'Controls correctes: el físic mira paràmetres, el químic el canvi de color i el biològic valida la mort d’espores.'
        : `Has encertat ${correct} de ${CONTROLS.length} controls.`,
  };
}
