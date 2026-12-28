import { describe, expect, it } from 'vitest';
import {
  WASTE_GROUPS,
  WASTE_ITEMS,
  evaluateWasteAssignment,
  evaluateWasteBatch,
  type WasteGroup,
} from '../waste';

describe('residus · catàleg', () => {
  it('té els quatre grups del Decret 27/1999', () => {
    expect(WASTE_GROUPS.map((g) => g.id)).toEqual(['I', 'II', 'III', 'IV']);
  });

  it('té un lot realista de com a mínim 12 ítems', () => {
    expect(WASTE_ITEMS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(WASTE_ITEMS.map((i) => i.id)).size).toBe(WASTE_ITEMS.length);
    expect(WASTE_ITEMS.some((i) => i.isSharps)).toBe(true);
    expect(WASTE_ITEMS.some((i) => i.isCytotoxic)).toBe(true);
  });
});

describe('evaluateWasteAssignment', () => {
  it('accepta el grup correcte amb explicació', () => {
    const item = WASTE_ITEMS.find((i) => i.id === 'restes-menjar');
    expect(item).toBeDefined();
    if (!item) return;
    const res = evaluateWasteAssignment(item, 'I');
    expect(res.correct).toBe(true);
    expect(res.redLine).toBe(false);
    expect(res.message.length).toBeGreaterThan(10);
  });

  it('Línia Vermella: punxant/tallant al Grup I o II', () => {
    const sharps = WASTE_ITEMS.find((i) => i.isSharps);
    expect(sharps).toBeDefined();
    if (!sharps) return;
    for (const group of ['I', 'II'] as WasteGroup[]) {
      const res = evaluateWasteAssignment(sharps, group);
      expect(res.correct).toBe(false);
      expect(res.redLine).toBe(true);
      expect(res.message).toContain('Línia Vermella');
      expect(res.message).toContain('Decret 27/1999');
    }
  });

  it('Línia Vermella: citotòxic al Grup I o II', () => {
    const cyto = WASTE_ITEMS.find((i) => i.isCytotoxic);
    expect(cyto).toBeDefined();
    if (!cyto) return;
    for (const group of ['I', 'II'] as WasteGroup[]) {
      const res = evaluateWasteAssignment(cyto, group);
      expect(res.redLine).toBe(true);
    }
    expect(evaluateWasteAssignment(cyto, 'IV').correct).toBe(true);
  });

  it('error sense Línia Vermella si el residu no és crític', () => {
    const item = WASTE_ITEMS.find((i) => i.id === 'guants-neteja');
    expect(item).toBeDefined();
    if (!item) return;
    const res = evaluateWasteAssignment(item, 'I');
    expect(res.correct).toBe(false);
    expect(res.redLine).toBe(false);
  });

  it('cap punxant ni citotòxic no té grup I o II com a correcte', () => {
    for (const item of WASTE_ITEMS) {
      if (item.isSharps || item.isCytotoxic) {
        expect(item.group).not.toBe('I');
        expect(item.group).not.toBe('II');
      }
    }
  });
});

describe('evaluateWasteBatch', () => {
  it('passed només si tot el lot és correcte', () => {
    const all: Record<string, WasteGroup> = Object.fromEntries(
      WASTE_ITEMS.map((i) => [i.id, i.group])
    );
    const ok = evaluateWasteBatch(all);
    expect(ok.passed).toBe(true);
    expect(ok.correct).toBe(WASTE_ITEMS.length);
    expect(ok.redLines).toBe(0);
  });

  it('una Línia Vermella suspèn el lot', () => {
    const sharps = WASTE_ITEMS.find((i) => i.isSharps);
    if (!sharps) return;
    const all: Record<string, WasteGroup> = Object.fromEntries(
      WASTE_ITEMS.map((i) => [i.id, i.group])
    );
    all[sharps.id] = 'I';
    const res = evaluateWasteBatch(all);
    expect(res.passed).toBe(false);
    expect(res.redLines).toBe(1);
  });

  it('marca els ítems sense classificar', () => {
    const res = evaluateWasteBatch({});
    expect(res.passed).toBe(false);
    expect(res.errors.length).toBe(WASTE_ITEMS.length);
  });
});
