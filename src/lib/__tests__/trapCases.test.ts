import { describe, expect, it } from 'vitest';
import {
  TRAP_CASES,
  TRAP_CASE_TIME_SECONDS,
  evaluateTrapCase,
  evaluateTrapSession,
  redLineCases,
} from '../trapCases';

describe('catàleg de Trap Cases', () => {
  it('hi ha 12 casos nous amb id únic', () => {
    expect(TRAP_CASES).toHaveLength(12);
    expect(new Set(TRAP_CASES.map((c) => c.id)).size).toBe(12);
  });

  it('cada cas té 3 opcions, índex correcte vàlid, explicació i referències oficials', () => {
    for (const c of TRAP_CASES) {
      expect(c.options).toHaveLength(3);
      expect([0, 1, 2]).toContain(c.correctIndex);
      expect(c.explanation.length).toBeGreaterThan(30);
      expect(c.scenario.length).toBeGreaterThan(30);
      expect(c.references.length).toBeGreaterThanOrEqual(1);
      for (const ref of c.references) {
        expect(ref.url?.startsWith('https://')).toBe(true);
      }
    }
  });

  it('cobreix els 12 temes exigits', () => {
    const text = JSON.stringify(TRAP_CASES).toLowerCase();
    for (const keyword of [
      'tipp-ex',
      'secret professional',
      'intrusisme',
      'nanda',
      'hipoglucèmia',
      'broncoaspiració',
      'upp / lpp',
      'benes compressives',
      'fefo',
      'risc autolític',
      'anti-infoxicació',
      'svb i dea',
    ]) {
      expect(text).toContain(keyword);
    }
  });

  it('marca les Línies Vermelles crítiques amb la seva etiqueta', () => {
    const lv = redLineCases();
    expect(lv.length).toBeGreaterThanOrEqual(2);
    for (const c of lv) {
      expect(c.isRedLine).toBe(true);
      expect(c.lvTag).toBeTruthy();
    }
    expect(lv.find((c) => c.id === 'risc-autolitic')?.lvTag).toBe('LV-T4');
    expect(lv.find((c) => c.id === 'anti-infoxicacio')?.lvTag).toBe('LV2');
    expect(lv.find((c) => c.id === 'zero-tipp-ex')).toBeDefined();
    expect(lv.find((c) => c.id === 'hipoglucemia-via-oral')).toBeDefined();
  });

  it('el temporitzador és positiu i raonable', () => {
    expect(TRAP_CASE_TIME_SECONDS).toBeGreaterThanOrEqual(30);
    expect(TRAP_CASE_TIME_SECONDS).toBeLessThanOrEqual(90);
  });
});

describe('evaluateTrapCase', () => {
  it('encertar dona correct i explicació', () => {
    for (const c of TRAP_CASES) {
      const res = evaluateTrapCase(c, c.correctIndex);
      expect(res.correct).toBe(true);
      expect(res.redLine).toBe(false);
    }
  });

  it('hard gate LV: equivocar un cas crític dona redLine', () => {
    for (const c of redLineCases()) {
      const wrongIndex = c.correctIndex === 0 ? 1 : 0;
      const res = evaluateTrapCase(c, wrongIndex);
      expect(res.correct).toBe(false);
      expect(res.redLine).toBe(true);
      expect(res.message).toContain('Línia Vermella');
    }
  });

  it('equivocar un cas no crític no dona redLine', () => {
    const c = TRAP_CASES.find((x) => !x.isRedLine);
    expect(c).toBeDefined();
    if (!c) return;
    const wrongIndex = c.correctIndex === 0 ? 1 : 0;
    const res = evaluateTrapCase(c, wrongIndex);
    expect(res.correct).toBe(false);
    expect(res.redLine).toBe(false);
  });
});

describe('evaluateTrapSession', () => {
  const allCorrect = Object.fromEntries(TRAP_CASES.map((c) => [c.id, c.correctIndex]));

  it('tots encertats → passed', () => {
    const res = evaluateTrapSession(allCorrect);
    expect(res.passed).toBe(true);
    expect(res.correct).toBe(12);
    expect(res.lvFailed).toEqual([]);
  });

  it('una Línia Vermella fallada suspèn la sessió encara que la resta sigui bé', () => {
    const lv = redLineCases()[0];
    const answers = {
      ...allCorrect,
      [lv.id]: lv.correctIndex === 0 ? 1 : 0,
    };
    const res = evaluateTrapSession(answers);
    expect(res.passed).toBe(false);
    expect(res.lvFailed).toContain(lv.id);
  });

  it('10 encerts sense cap LV fallada passen; amb 9 no', () => {
    const nonLv = TRAP_CASES.filter((c) => !c.isRedLine);
    const failTwo: Record<string, number> = { ...allCorrect };
    const wrong = (idx: number): number => (idx === 0 ? 1 : 0);
    failTwo[nonLv[0].id] = wrong(nonLv[0].correctIndex);
    failTwo[nonLv[1].id] = wrong(nonLv[1].correctIndex);
    expect(evaluateTrapSession(failTwo).passed).toBe(true);

    const failThree: Record<string, number> = { ...failTwo };
    failThree[nonLv[2].id] = wrong(nonLv[2].correctIndex);
    const res = evaluateTrapSession(failThree);
    expect(res.passed).toBe(false);
    expect(res.correct).toBe(9);
  });
});
