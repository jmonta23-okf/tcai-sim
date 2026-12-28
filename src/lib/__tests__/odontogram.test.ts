import { describe, expect, it } from 'vitest';
import {
  DICTATION_CASES,
  FDI_ADULT_TEETH,
  FDI_DECIDUOUS_TEETH,
  SURFACES,
  TOOTH_STATES,
  WHOLE_TOOTH_STATES,
  evaluateOdontogram,
  isValidFdiTooth,
  mapToEntries,
  setSurfaceState,
  type DictationFinding,
} from '../odontogram';

describe('numeració FDI', () => {
  it('té les 32 peces adultes en ordre 18–11 / 21–28 / 48–41 / 31–38', () => {
    expect(FDI_ADULT_TEETH).toHaveLength(32);
    expect(new Set(FDI_ADULT_TEETH).size).toBe(32);
    expect(FDI_ADULT_TEETH.slice(0, 8)).toEqual([18, 17, 16, 15, 14, 13, 12, 11]);
    expect(FDI_ADULT_TEETH.slice(8, 16)).toEqual([21, 22, 23, 24, 25, 26, 27, 28]);
    expect(FDI_ADULT_TEETH.slice(16, 24)).toEqual([48, 47, 46, 45, 44, 43, 42, 41]);
    expect(FDI_ADULT_TEETH.slice(24, 32)).toEqual([31, 32, 33, 34, 35, 36, 37, 38]);
  });

  it('té les 20 peces temporals 55–51 / 61–65 / 85–81 / 71–75', () => {
    expect(FDI_DECIDUOUS_TEETH).toHaveLength(20);
    expect(FDI_DECIDUOUS_TEETH.slice(0, 5)).toEqual([55, 54, 53, 52, 51]);
    expect(FDI_DECIDUOUS_TEETH.slice(5, 10)).toEqual([61, 62, 63, 64, 65]);
    expect(FDI_DECIDUOUS_TEETH.slice(10, 15)).toEqual([85, 84, 83, 82, 81]);
    expect(FDI_DECIDUOUS_TEETH.slice(15, 20)).toEqual([71, 72, 73, 74, 75]);
  });

  it('valida les peces FDI', () => {
    expect(isValidFdiTooth(16)).toBe(true);
    expect(isValidFdiTooth(55)).toBe(true);
    expect(isValidFdiTooth(19)).toBe(false);
    expect(isValidFdiTooth(99)).toBe(false);
    expect(isValidFdiTooth(0)).toBe(false);
  });

  it('les 5 superfícies i els 8 estats són els esperats', () => {
    expect(SURFACES.map((s) => s.id)).toEqual(['M', 'D', 'V', 'L', 'O']);
    expect(TOOTH_STATES).toHaveLength(8);
    expect(WHOLE_TOOTH_STATES).toEqual(['corona', 'endodoncia', 'absencia', 'implant']);
  });
});

describe('dictats', () => {
  it('hi ha 3 casos amb troballes suficients', () => {
    expect(DICTATION_CASES).toHaveLength(3);
    for (const c of DICTATION_CASES) {
      expect(c.findings.length).toBeGreaterThanOrEqual(4);
      expect(c.dictation.length).toBeGreaterThan(40);
      for (const f of c.findings) {
        expect(isValidFdiTooth(f.tooth)).toBe(true);
      }
    }
  });

  it('registrar exactament el dictat dona 100 % i passed', () => {
    for (const c of DICTATION_CASES) {
      const res = evaluateOdontogram(c.findings, c.findings);
      expect(res.passed).toBe(true);
      expect(res.score).toBe(100);
      expect(res.missing).toEqual([]);
      expect(res.extra).toEqual([]);
    }
  });

  it('detecta superfície a superfície el que falta', () => {
    const c = DICTATION_CASES[0];
    const partial: DictationFinding[] = c.findings.slice(0, c.findings.length - 1);
    const res = evaluateOdontogram(partial, c.findings);
    expect(res.passed).toBe(false);
    expect(res.missing).toHaveLength(1);
    expect(res.matched).toBe(c.findings.length - 1);
    expect(res.score).toBeLessThan(100);
  });

  it('detecta les troballes que sobren', () => {
    const c = DICTATION_CASES[0];
    const extra = { tooth: 11, surface: 'M' as const, state: 'carie' as const };
    const res = evaluateOdontogram([...c.findings, extra], c.findings);
    expect(res.passed).toBe(false);
    expect(res.extra).toEqual([extra]);
  });

  it('una troballa amb una superfície diferent compta com a error', () => {
    const c = DICTATION_CASES[0];
    const wrong = c.findings.map((f, i) =>
      i === 0 ? { ...f, surface: f.surface === 'O' ? ('V' as const) : ('O' as const) } : f
    );
    const res = evaluateOdontogram(wrong, c.findings);
    expect(res.passed).toBe(false);
    expect(res.missing).toHaveLength(1);
    expect(res.extra).toHaveLength(1);
  });
});

describe('mapa de superfícies', () => {
  it('setSurfaceState afegeix, substitueix i esborra amb estat sa', () => {
    let map = setSurfaceState({}, 16, 'O', 'carie');
    expect(map).toEqual({ '16:O': 'carie' });
    map = setSurfaceState(map, 16, 'D', 'carie');
    map = setSurfaceState(map, 16, 'O', 'sa');
    expect(map).toEqual({ '16:D': 'carie' });
  });

  it('mapToEntries fa el camí invers', () => {
    const map = { '16:O': 'carie' as const, '26:D': 'obturacio' as const };
    const entries = mapToEntries(map);
    expect(entries).toContainEqual({ tooth: 16, surface: 'O', state: 'carie' });
    expect(entries).toContainEqual({ tooth: 26, surface: 'D', state: 'obturacio' });
    expect(entries).toHaveLength(2);
  });
});
