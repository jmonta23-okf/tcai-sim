/**
 * vitalsBalance.ts — Estació 3: constants vitals, oxigenoteràpia i balanç hídric.
 *
 * · Inflat de la TA: 20–30 mmHg per sobre de l'últim pols percebut (palpació).
 * · MPOC: SatO₂ objectiu 88–92 % (mai buscar 95–100 %: risc d'hipercàpnia,
 *   efecte Haldane i pèrdua de l'estímul hipòxic).
 * · Amb O₂ només s'usa hidratant hidrosoluble (mai vaselina ni olis).
 * · Balanç hídric exacte en mL i mL/h sobre 24 h.
 *
 * Línia Vermella: buscar SatO₂ > 95 % en MPOC o aplicar vaselina amb O₂.
 */

export type VitalFlag =
  | 'taquicardia'
  | 'bradicardia'
  | 'taquipnea'
  | 'bradipnea'
  | 'febre'
  | 'hipotermia'
  | 'hipoxemia'
  | 'dolor';

export const VITAL_FLAG_LABELS: Record<VitalFlag, string> = {
  taquicardia: 'Taquicàrdia (FC > 100/min)',
  bradicardia: 'Bradicàrdia (FC < 60/min)',
  taquipnea: 'Taquipnea (FR > 20/min)',
  bradipnea: 'Bradipnea (FR < 12/min)',
  febre: 'Febre (Tª ≥ 38 °C)',
  hipotermia: 'Hipotermia (Tª < 35 °C)',
  hipoxemia: 'Hipoxèmia (SatO₂ < 94 %)',
  dolor: 'Dolor significatiu (EVA ≥ 4)',
};

export interface VitalSigns {
  taSys: number;
  taDia: number;
  fc: number;
  fr: number;
  temp: number;
  spo2: number;
  eva: number;
}

export interface FluidEntry {
  label: string;
  ml: number;
}

export interface VitalsCase {
  id: string;
  title: string;
  patient: string;
  context: string;
  vitals: VitalSigns;
  /** Pressió sistòlica percebent per palpació (últim pols percebut). */
  palpatedSystolic: number;
  /** Rang objectiu de SatO₂ segons el cas. */
  oxygenTarget: { min: number; max: number };
  isCopd: boolean;
  entries: FluidEntry[];
  exits: FluidEntry[];
  /** Pèrdues insensibles indicades (mL/24 h). */
  insensible: number;
  /** Constants esperades (classificació). */
  expectedFlags: VitalFlag[];
}

export const VITALS_CASES: readonly VitalsCase[] = [
  {
    id: 'mpoc',
    title: 'Pacient amb MPOC',
    patient: 'Pacient 1 · home de 68 anys',
    context:
      'Ingrés per agudització de MPOC. Disnea moderada, saturació baixa en aire ambient. Consta diagnòstic de MPOC en l’informe d’ingrés.',
    vitals: { taSys: 132, taDia: 80, fc: 92, fr: 22, temp: 36.8, spo2: 88, eva: 2 },
    palpatedSystolic: 110,
    oxygenTarget: { min: 88, max: 92 },
    isCopd: true,
    entries: [
      { label: 'Via oral', ml: 1500 },
      { label: 'Via endovenosa', ml: 500 },
    ],
    exits: [{ label: 'Orina', ml: 1200 }],
    insensible: 500,
    expectedFlags: ['taquipnea', 'hipoxemia'],
  },
  {
    id: 'postoperat',
    title: 'Pacient postoperat',
    patient: 'Pacient 2 · dona de 54 anys',
    context:
      'Segon dia després d’una hemicolectomia. Drenatge abdominal actiu, dolor incisional, taquicàrdia lleu.',
    vitals: { taSys: 112, taDia: 70, fc: 108, fr: 20, temp: 37.6, spo2: 95, eva: 6 },
    palpatedSystolic: 90,
    oxygenTarget: { min: 94, max: 98 },
    isCopd: false,
    entries: [
      { label: 'Via oral', ml: 800 },
      { label: 'Via endovenosa', ml: 2400 },
    ],
    exits: [
      { label: 'Orina', ml: 1500 },
      { label: 'Drenatge abdominal', ml: 350 },
    ],
    insensible: 500,
    expectedFlags: ['taquicardia', 'dolor'],
  },
  {
    id: 'febre-deshidratacio',
    title: 'Pacient amb febre i deshidratació',
    patient: 'Pacient 3 · home de 78 anys',
    context:
      'Febre alta de 48 h amb diarrea i vòmits. Pell seca, mucoses envermellides, taquicàrdia i taquipnea.',
    vitals: { taSys: 98, taDia: 60, fc: 118, fr: 24, temp: 38.9, spo2: 93, eva: 3 },
    palpatedSystolic: 80,
    oxygenTarget: { min: 94, max: 98 },
    isCopd: false,
    entries: [
      { label: 'Via oral', ml: 900 },
      { label: 'Via endovenosa', ml: 1500 },
    ],
    exits: [
      { label: 'Orina', ml: 800 },
      { label: 'Vòmits', ml: 300 },
    ],
    insensible: 600,
    expectedFlags: ['taquicardia', 'taquipnea', 'febre', 'hipoxemia'],
  },
];

/** Classifica les constants d'un pacient segons els llindars de l'estació. */
export function classifyVitals(v: VitalSigns): VitalFlag[] {
  const flags: VitalFlag[] = [];
  if (v.fc > 100) flags.push('taquicardia');
  if (v.fc < 60) flags.push('bradicardia');
  if (v.fr > 20) flags.push('taquipnea');
  if (v.fr < 12) flags.push('bradipnea');
  if (v.temp >= 38) flags.push('febre');
  if (v.temp < 35) flags.push('hipotermia');
  if (v.spo2 < 94) flags.push('hipoxemia');
  if (v.eva >= 4) flags.push('dolor');
  return flags;
}

/** Inflat correcte de la TA: 20–30 mmHg per sobre del pols percebut. */
export function inflationRange(palpatedSystolic: number): { min: number; max: number } {
  return { min: palpatedSystolic + 20, max: palpatedSystolic + 30 };
}

export function evaluateInflation(selected: number, palpatedSystolic: number): boolean {
  const { min, max } = inflationRange(palpatedSystolic);
  return selected >= min && selected <= max;
}

export interface OxygenEvaluation {
  correct: boolean;
  redLine: boolean;
  message: string;
}

/**
 * Avalua el rang objectiu de SatO₂ triat per a un cas.
 * En MPOC, qualsevol objectiu per sobre de 92 % (o buscar 95–100 %) és LV.
 */
export function evaluateOxygenTarget(
  caseData: Pick<VitalsCase, 'isCopd' | 'oxygenTarget'>,
  min: number,
  max: number
): OxygenEvaluation {
  if (caseData.isCopd) {
    if (max > 92 || min > 92) {
      return {
        correct: false,
        redLine: true,
        message:
          'Línia Vermella: en MPOC no s’ha de buscar SatO₂ > 92 %. L’objectiu és 88–92 %; ' +
          'passar de 95 % pot produir hipercàpnia (efecte Haldane i pèrdua de l’estímul hipòxic).',
      };
    }
    if (min < 88 || max > 92) {
      return {
        correct: false,
        redLine: false,
        message: 'El rang és massa ampli o baix: en MPOC l’objectiu és 88–92 %.',
      };
    }
    return { correct: true, redLine: false, message: 'Correcte: en MPOC l’objectiu és 88–92 %. Vermell/hipoxèmia per sota, hipercàpnia per sobre.' };
  }

  if (min >= 94 && max <= 98) {
    return { correct: true, redLine: false, message: 'Correcte: en un pacient sense MPOC l’objectiu habitual és 94–98 %.' };
  }
  return {
    correct: false,
    redLine: false,
    message: 'Rang incorrecte: per a un pacient sense MPOC l’objectiu és 94–98 %.',
  };
}

export type HumidifierId = 'hidrosoluble' | 'vaselina' | 'oli';

export const HUMIDIFIER_OPTIONS: readonly { id: HumidifierId; label: string }[] = [
  { id: 'hidrosoluble', label: 'Hidratant hidrosoluble estèril' },
  { id: 'vaselina', label: 'Vaselina' },
  { id: 'oli', label: 'Oli corporal' },
];

export interface HumidifierEvaluation {
  correct: boolean;
  redLine: boolean;
  message: string;
}

/** Avalua l'hidratant per a oxigenoteràpia. */
export function evaluateHumidifier(option: HumidifierId): HumidifierEvaluation {
  if (option === 'hidrosoluble') {
    return {
      correct: true,
      redLine: false,
      message: 'Correcte: amb O₂ només es pot fer servir hidratant hidrosoluble estèril.',
    };
  }
  return {
    correct: false,
    redLine: true,
    message:
      'Línia Vermella: la vaselina i els olis són inflamables i no es poden aplicar amb oxigenoteràpia. ' +
      'Cal un hidratant hidrosoluble estèril.',
  };
}

export interface BalanceTotals {
  totalIn: number;
  totalOut: number;
  balance: number;
  perHour: number;
}

/** Calcula el balanç hídric de 24 h (entrades − sortides, incloses insensibles). */
export function computeFluidBalance(
  entries: readonly FluidEntry[],
  exits: readonly FluidEntry[],
  insensible: number
): BalanceTotals {
  const totalIn = entries.reduce((sum, e) => sum + e.ml, 0);
  const totalOut =
    exits.reduce((sum, e) => sum + e.ml, 0) + insensible;
  const balance = totalIn - totalOut;
  const perHour = Math.round((balance / 24) * 10) / 10;
  return { totalIn, totalOut, balance, perHour };
}

export interface BalanceEvaluation {
  passed: boolean;
  errors: string[];
}

/** Avalua les xifres de balanç introduïdes per l'alumne. */
export function evaluateBalance(
  caseData: Pick<VitalsCase, 'entries' | 'exits' | 'insensible'>,
  answer: BalanceTotals
): BalanceEvaluation {
  const expected = computeFluidBalance(caseData.entries, caseData.exits, caseData.insensible);
  const errors: string[] = [];
  if (answer.totalIn !== expected.totalIn) {
    errors.push(`Entrades: hauries d’obtenir ${expected.totalIn} mL.`);
  }
  if (answer.totalOut !== expected.totalOut) {
    errors.push(`Sortides: hauries d’obtenir ${expected.totalOut} mL (inclou ${caseData.insensible} mL de pèrdues insensibles).`);
  }
  if (answer.balance !== expected.balance) {
    errors.push(`Balanç: hauries d’obtenir ${expected.balance} mL.`);
  }
  if (Math.abs(answer.perHour - expected.perHour) > 0.1) {
    errors.push(`mL/h: hauries d’obtenir ${expected.perHour.toString().replace('.', ',')} mL/h.`);
  }
  return { passed: errors.length === 0, errors };
}
