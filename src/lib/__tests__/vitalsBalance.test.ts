import { describe, expect, it } from 'vitest';
import {
  VITALS_CASES,
  classifyVitals,
  computeFluidBalance,
  evaluateBalance,
  evaluateHumidifier,
  evaluateInflation,
  evaluateOxygenTarget,
  inflationRange,
  type VitalsCase,
} from '../vitalsBalance';

const mpoc = VITALS_CASES.find((c) => c.isCopd) as VitalsCase;
const postop = VITALS_CASES.find((c) => c.id === 'postoperat') as VitalsCase;
const febre = VITALS_CASES.find((c) => c.id === 'febre-deshidratacio') as VitalsCase;

describe('casos de constants', () => {
  it('n’hi ha 3, amb un MPOC, un postoperat i un amb febre/deshidratació', () => {
    expect(VITALS_CASES).toHaveLength(3);
    expect(mpoc).toBeDefined();
    expect(postop).toBeDefined();
    expect(febre).toBeDefined();
    expect(VITALS_CASES.filter((c) => c.isCopd)).toHaveLength(1);
  });

  it('els senyals esperats coincideixen amb la classificació real de les constants', () => {
    for (const c of VITALS_CASES) {
      const flags = classifyVitals(c.vitals);
      expect(flags.sort()).toEqual([...c.expectedFlags].sort());
    }
  });
});

describe('inflat de la TA', () => {
  it('rang de 20–30 mmHg per sobre del pols percebut', () => {
    expect(inflationRange(110)).toEqual({ min: 130, max: 140 });
    expect(evaluateInflation(130, 110)).toBe(true);
    expect(evaluateInflation(140, 110)).toBe(true);
    expect(evaluateInflation(129, 110)).toBe(false);
    expect(evaluateInflation(141, 110)).toBe(false);
  });
});

describe('oxigenoteràpia segura', () => {
  it('MPOC: l’objectiu és 88–92 %', () => {
    expect(mpoc.oxygenTarget).toEqual({ min: 88, max: 92 });
    const res = evaluateOxygenTarget(mpoc, 88, 92);
    expect(res.correct).toBe(true);
    expect(res.redLine).toBe(false);
  });

  it('Línia Vermella: buscar 95–100 % en MPOC', () => {
    for (const preset of [
      { min: 95, max: 100 },
      { min: 94, max: 98 },
      { min: 88, max: 95 },
    ]) {
      const res = evaluateOxygenTarget(mpoc, preset.min, preset.max);
      expect(res.correct).toBe(false);
      expect(res.redLine).toBe(true);
      expect(res.message).toContain('Línia Vermella');
    }
  });

  it('sense MPOC l’objectiu és 94–98 %', () => {
    expect(evaluateOxygenTarget(postop, 94, 98).correct).toBe(true);
    const low = evaluateOxygenTarget(postop, 88, 92);
    expect(low.correct).toBe(false);
    expect(low.redLine).toBe(false);
  });

  it('hidratant: només hidrosoluble; vaselina i oli són Línia Vermella', () => {
    expect(evaluateHumidifier('hidrosoluble').correct).toBe(true);
    for (const opt of ['vaselina', 'oli'] as const) {
      const res = evaluateHumidifier(opt);
      expect(res.correct).toBe(false);
      expect(res.redLine).toBe(true);
      expect(res.message).toContain('Línia Vermella');
    }
  });
});

describe('balanç hídric', () => {
  it('calcula entrades, sortides (amb insensibles), balanç i mL/h exactes', () => {
    expect(computeFluidBalance(mpoc.entries, mpoc.exits, mpoc.insensible)).toEqual({
      totalIn: 2000,
      totalOut: 1700,
      balance: 300,
      perHour: 12.5,
    });

    expect(computeFluidBalance(postop.entries, postop.exits, postop.insensible)).toEqual({
      totalIn: 3200,
      totalOut: 2350,
      balance: 850,
      perHour: 35.4,
    });

    expect(computeFluidBalance(febre.entries, febre.exits, febre.insensible)).toEqual({
      totalIn: 2400,
      totalOut: 1700,
      balance: 700,
      perHour: 29.2,
    });
  });

  it('evaluateBalance accepta les xifres correctes i rebutja les errònies', () => {
    const ok = evaluateBalance(mpoc, computeFluidBalance(mpoc.entries, mpoc.exits, mpoc.insensible));
    expect(ok.passed).toBe(true);

    const wrong = evaluateBalance(mpoc, {
      totalIn: 2000,
      totalOut: 1200,
      balance: 800,
      perHour: 33.3,
    });
    expect(wrong.passed).toBe(false);
    expect(wrong.errors.length).toBeGreaterThanOrEqual(2);
  });
});
