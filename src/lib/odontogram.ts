/**
 * odontogram.ts — Estació 5: odontograma FDI (32 peces adult, 20 temporals).
 *
 * El TCAI transcriu el que dicta l'odontòleg (LOPS 44/2003): registra, prepara
 * el material i mai no diagnostica. Tota correcció ha de deixar traçabilitat
 * (Llei 41/2002): zero Tipp-Ex.
 */

export type Surface = 'M' | 'D' | 'V' | 'L' | 'O';

export const SURFACES: readonly { id: Surface; label: string }[] = [
  { id: 'M', label: 'Mesial' },
  { id: 'D', label: 'Distal' },
  { id: 'V', label: 'Vestibular' },
  { id: 'L', label: 'Lingual / palatina' },
  { id: 'O', label: 'Oclusal / incisal' },
];

export type ToothStateId =
  | 'sa'
  | 'carie'
  | 'obturacio'
  | 'corona'
  | 'endodoncia'
  | 'absencia'
  | 'implant'
  | 'segellador';

export interface ToothStateInfo {
  id: ToothStateId;
  label: string;
  short: string;
  color: string;
}

export const TOOTH_STATES: readonly ToothStateInfo[] = [
  { id: 'sa', label: 'Sana', short: 'S', color: '#ffffff' },
  { id: 'carie', label: 'Càries', short: 'C', color: '#dc2626' },
  { id: 'obturacio', label: 'Obturació', short: 'O', color: '#2563eb' },
  { id: 'corona', label: 'Corona', short: 'K', color: '#ca8a04' },
  { id: 'endodoncia', label: 'Endodòncia', short: 'E', color: '#7c3aed' },
  { id: 'absencia', label: 'Absència / exodòncia', short: 'X', color: '#475569' },
  { id: 'implant', label: 'Implant', short: 'I', color: '#0d9488' },
  { id: 'segellador', label: 'Segellador', short: 'G', color: '#16a34a' },
];

/** Estats que s'apliquen a tota la peça: es registren a la superfície O. */
export const WHOLE_TOOTH_STATES: readonly ToothStateId[] = [
  'corona',
  'endodoncia',
  'absencia',
  'implant',
];

/** 32 peces de la dentició adulta en ordre FDI: 18–11, 21–28, 48–41, 31–38. */
export const FDI_ADULT_TEETH: readonly number[] = [
  ...Array.from({ length: 8 }, (_, i) => 18 - i),
  ...Array.from({ length: 8 }, (_, i) => 21 + i),
  ...Array.from({ length: 8 }, (_, i) => 48 - i),
  ...Array.from({ length: 8 }, (_, i) => 31 + i),
];

/** 20 peces de la dentició temporal: 55–51, 61–65, 85–81, 71–75. */
export const FDI_DECIDUOUS_TEETH: readonly number[] = [
  ...Array.from({ length: 5 }, (_, i) => 55 - i),
  ...Array.from({ length: 5 }, (_, i) => 61 + i),
  ...Array.from({ length: 5 }, (_, i) => 85 - i),
  ...Array.from({ length: 5 }, (_, i) => 71 + i),
];

export function isValidFdiTooth(tooth: number): boolean {
  return FDI_ADULT_TEETH.includes(tooth) || FDI_DECIDUOUS_TEETH.includes(tooth);
}

export interface DictationFinding {
  tooth: number;
  surface: Surface;
  state: ToothStateId;
}

export interface DictationCase {
  id: string;
  title: string;
  dictation: string;
  findings: DictationFinding[];
}

export const DICTATION_CASES: readonly DictationCase[] = [
  {
    id: 'cas-1',
    title: 'Dictat 1 · Càries i absència',
    dictation:
      'Dent 16: càries a la cara oclusal i a la cara distal. Dent 26: obturació a la cara oclusal. Dent 36: endodòncia. Dent 46: absència (exodòncia).',
    findings: [
      { tooth: 16, surface: 'O', state: 'carie' },
      { tooth: 16, surface: 'D', state: 'carie' },
      { tooth: 26, surface: 'O', state: 'obturacio' },
      { tooth: 36, surface: 'O', state: 'endodoncia' },
      { tooth: 46, surface: 'O', state: 'absencia' },
    ],
  },
  {
    id: 'cas-2',
    title: 'Dictat 2 · Segelladors i implant',
    dictation:
      'Dent 36: segellador a la cara oclusal. Dent 46: segellador a la cara oclusal. Dent 11: càries a la cara vestibular. Dent 24: obturació a la cara mesial. Dent 45: implant. Dent 27: corona.',
    findings: [
      { tooth: 36, surface: 'O', state: 'segellador' },
      { tooth: 46, surface: 'O', state: 'segellador' },
      { tooth: 11, surface: 'V', state: 'carie' },
      { tooth: 24, surface: 'M', state: 'obturacio' },
      { tooth: 45, surface: 'O', state: 'implant' },
      { tooth: 27, surface: 'O', state: 'corona' },
    ],
  },
  {
    id: 'cas-3',
    title: 'Dictat 3 · Peces del tercer molar',
    dictation:
      'Dent 38: càries a la cara oclusal i a la cara mesial. Dent 14: endodòncia. Dent 15: obturació a la cara distal i a la cara oclusal. Dent 37: segellador a la cara oclusal. Dent 18: absència.',
    findings: [
      { tooth: 38, surface: 'O', state: 'carie' },
      { tooth: 38, surface: 'M', state: 'carie' },
      { tooth: 14, surface: 'O', state: 'endodoncia' },
      { tooth: 15, surface: 'D', state: 'obturacio' },
      { tooth: 15, surface: 'O', state: 'obturacio' },
      { tooth: 37, surface: 'O', state: 'segellador' },
      { tooth: 18, surface: 'O', state: 'absencia' },
    ],
  },
];

export interface OdontogramEntry {
  tooth: number;
  surface: Surface;
  state: ToothStateId;
}

export interface OdontogramEvaluation {
  passed: boolean;
  matched: number;
  total: number;
  missing: DictationFinding[];
  extra: OdontogramEntry[];
  /** Puntuació 0–100 (proporció d'encerts sobre el total esperat). */
  score: number;
}

const entryKey = (e: { tooth: number; surface: Surface; state: ToothStateId }): string =>
  `${e.tooth}:${e.surface}:${e.state}`;

/**
 * Avalua el registre de l'alumne contra les troballes dictades.
 * Les troballes que falten i les que sobren es retornen per poder explicar
 * els errors superfície a superfície.
 */
export function evaluateOdontogram(
  entries: readonly OdontogramEntry[],
  findings: readonly DictationFinding[]
): OdontogramEvaluation {
  const expected = new Set(findings.map(entryKey));
  const given = new Set(entries.map(entryKey));

  const missing = findings.filter((f) => !given.has(entryKey(f)));
  const extra = entries.filter((e) => !expected.has(entryKey(e)));
  const matched = findings.filter((f) => given.has(entryKey(f))).length;
  const total = findings.length;
  const score = total === 0 ? 0 : Math.round((matched / total) * 100);

  return {
    passed: matched === total && extra.length === 0,
    matched,
    total,
    missing,
    extra,
    score,
  };
}

/** Aplica (o esborra, si `state === 'sa'`) una troballa al mapa de superfícies. */
export function setSurfaceState(
  map: Readonly<Record<string, ToothStateId>>,
  tooth: number,
  surface: Surface,
  state: ToothStateId
): Record<string, ToothStateId> {
  const next = { ...map };
  const key = `${tooth}:${surface}`;
  if (state === 'sa') delete next[key];
  else next[key] = state;
  return next;
}

/** Converteix el mapa superfície→estat en la llista d'entrades avaluable. */
export function mapToEntries(map: Readonly<Record<string, ToothStateId>>): OdontogramEntry[] {
  return Object.entries(map).map(([key, state]) => {
    const [toothRaw, surfaceRaw] = key.split(':');
    return {
      tooth: Number(toothRaw),
      surface: surfaceRaw as Surface,
      state,
    };
  });
}
