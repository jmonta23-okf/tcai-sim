/**
 * waste.ts — Estació 1: classificació de residus sanitaris (Decret 27/1999).
 *
 * Grups: I (assimilables a urbans), II (sanitaris no específics),
 * III (sanitaris específics / infecciosos, inclou punxants i tallants)
 * i IV (tipificats: citotòxics, medicaments caducats, químics, radiactius).
 *
 * Línia Vermella (hard gate): un punxant/tallant o un citotòxic al Grup I o II
 * suspèn l'estació automàticament.
 */

export type WasteGroup = 'I' | 'II' | 'III' | 'IV';

export interface WasteGroupInfo {
  id: WasteGroup;
  name: string;
  description: string;
}

export const WASTE_GROUPS: readonly WasteGroupInfo[] = [
  {
    id: 'I',
    name: 'Grup I',
    description: 'Assimilables a urbans: restes de menjar i materials no sanitaris.',
  },
  {
    id: 'II',
    name: 'Grup II',
    description: 'Sanitaris no específics: material de cures sense risc infecciós.',
  },
  {
    id: 'III',
    name: 'Grup III',
    description: 'Sanitaris específics: infecciosos i punxants/tallants (contenidor rígid).',
  },
  {
    id: 'IV',
    name: 'Grup IV',
    description: 'Tipificats: citotòxics, medicaments caducats, químics i radiactius.',
  },
];

export interface WasteItem {
  id: string;
  name: string;
  group: WasteGroup;
  /** Punxant o tallant (agulla, bisturí, vidre…). */
  isSharps?: boolean;
  /** Citotòxic o citostàtic (quimioteràpia). */
  isCytotoxic?: boolean;
  explanation: string;
}

export const WASTE_ITEMS: readonly WasteItem[] = [
  {
    id: 'restes-menjar',
    name: 'Restes de menjar de la safata del pacient',
    group: 'I',
    explanation:
      'És un residu assimilable a urbà (Grup I): no ha estat en contacte amb material sanitari contaminat.',
  },
  {
    id: 'paper-safata',
    name: 'Paper i cartró nets de la safata',
    group: 'I',
    explanation: 'Residu no sanitari: Grup I.',
  },
  {
    id: 'guants-neteja',
    name: 'Guants d’examen d’un canvi de bolquers sense infecció',
    group: 'II',
    explanation:
      'Material sanitari no específic sense risc infecciós conegut: Grup II.',
  },
  {
    id: 'tovalloletes',
    name: 'Tovalloletes d’un sol ús d’un pacient sense malaltia transmissible',
    group: 'II',
    explanation: 'Sanitari no específic: Grup II.',
  },
  {
    id: 'compresa-sang',
    name: 'Compresa xopada de sang',
    group: 'III',
    explanation:
      'Material amb sang o fluids biològics: residu sanitari específic infecciós (Grup III).',
  },
  {
    id: 'agulla',
    name: 'Agulla hipodèrmica usada',
    group: 'III',
    isSharps: true,
    explanation:
      'Punxant: Grup III en contenidor rígid. No s’ha de reencapsular mai.',
  },
  {
    id: 'bisturi',
    name: 'Fulla de bisturí',
    group: 'III',
    isSharps: true,
    explanation: 'Tallant: Grup III en contenidor rígid.',
  },
  {
    id: 'bossa-sang',
    name: 'Bossa de transfusió buidada',
    group: 'III',
    explanation: 'Residu amb hemoderivats: Grup III.',
  },
  {
    id: 'cultiu',
    name: 'Tub de cultiu de microbiologia',
    group: 'III',
    explanation: 'Mostra microbiològica: Grup III.',
  },
  {
    id: 'citostatic',
    name: 'Medicament citotòxic caducat',
    group: 'IV',
    isCytotoxic: true,
    explanation:
      'Citotòxic: Grup IV amb contenidor específic de citostàtics. Mai amb els grups I o II.',
  },
  {
    id: 'perfusio-quimio',
    name: 'Bossa de perfusió de quimioteràpia',
    group: 'IV',
    isCytotoxic: true,
    explanation: 'Residu citotòxic: Grup IV.',
  },
  {
    id: 'termometre-mercuri',
    name: 'Termòmetre de mercuri trencat',
    group: 'IV',
    explanation: 'Residu químic tipificat: Grup IV.',
  },
  {
    id: 'medicament-caducat',
    name: 'Caixa de medicaments caducats (no citotòxics)',
    group: 'IV',
    explanation: 'Medicament caducat: Grup IV (circuit de medicaments).',
  },
  {
    id: 'formaldehid',
    name: 'Ampolla de formaldehid',
    group: 'IV',
    explanation: 'Producte químic tipificat: Grup IV.',
  },
];

export interface WasteEvaluation {
  correct: boolean;
  redLine: boolean;
  message: string;
}

/** Avalua una assignació d'un residu a un grup. */
export function evaluateWasteAssignment(item: WasteItem, group: WasteGroup): WasteEvaluation {
  if (group === item.group) {
    return { correct: true, redLine: false, message: `Correcte: ${item.explanation}` };
  }
  if ((item.isSharps || item.isCytotoxic) && (group === 'I' || group === 'II')) {
    const tipus = item.isSharps ? 'punxant/tallant' : 'citotòxic';
    return {
      correct: false,
      redLine: true,
      message:
        `Línia Vermella (Decret 27/1999): un residu ${tipus} mai no va al Grup ${group}. ` +
        `Correspon al Grup ${item.group}. ${item.explanation}`,
    };
  }
  return {
    correct: false,
    redLine: false,
    message: `No és el grup correcte: correspon al Grup ${item.group}. ${item.explanation}`,
  };
}

export interface WasteBatchResult {
  passed: boolean;
  correct: number;
  total: number;
  redLines: number;
  errors: string[];
}

/** Avalua un lot complet d'assignacions (mapa itemId → grup). */
export function evaluateWasteBatch(
  assignments: Readonly<Record<string, WasteGroup>>
): WasteBatchResult {
  let correct = 0;
  let redLines = 0;
  const errors: string[] = [];

  for (const item of WASTE_ITEMS) {
    const chosen = assignments[item.id];
    if (!chosen) {
      errors.push(`${item.name}: sense classificar`);
      continue;
    }
    const res = evaluateWasteAssignment(item, chosen);
    if (res.correct) correct += 1;
    if (res.redLine) redLines += 1;
    if (!res.correct) errors.push(`${item.name}: ${res.message}`);
  }

  return {
    passed: redLines === 0 && correct === WASTE_ITEMS.length,
    correct,
    total: WASTE_ITEMS.length,
    redLines,
    errors,
  };
}
