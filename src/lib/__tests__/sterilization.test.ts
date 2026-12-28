import { describe, expect, it } from 'vitest';
import {
  CONTROLS,
  INSTRUMENTS,
  SPAULDING_LABELS,
  STERILIZATION_CHAIN,
  evaluateChain,
  evaluateControls,
  evaluateSpaulding,
  type ControlType,
  type SpauldingClass,
} from '../sterilization';

describe('classificació de Spaulding', () => {
  it('inclou com a mínim 10 instruments reals', () => {
    expect(INSTRUMENTS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(INSTRUMENTS.map((i) => i.id)).size).toBe(INSTRUMENTS.length);
    for (const inst of INSTRUMENTS) {
      expect(['critic', 'semicritic', 'nocritic']).toContain(inst.classification);
    }
  });

  it('cobreix les tres classes', () => {
    const classes = new Set(INSTRUMENTS.map((i) => i.classification));
    expect(classes.has('critic')).toBe(true);
    expect(classes.has('semicritic')).toBe(true);
    expect(classes.has('nocritic')).toBe(true);
  });

  it('critic → esterilització; semicrític → DAN; no crític → desinfecció baixa-mitjana', () => {
    for (const inst of INSTRUMENTS) {
      if (inst.classification === 'critic') {
        expect(inst.method.toLowerCase()).toContain('esterilització');
      } else if (inst.classification === 'semicritic') {
        expect(inst.method).toMatch(/DAN|Esterilització/);
      } else {
        expect(inst.method.toLowerCase()).toContain('desinfecció baixa');
      }
    }
  });

  it('accepta la classe correcta i rebutja la incorrecta', () => {
    const pinces = INSTRUMENTS.find((i) => i.id === 'pinces-cirurgia');
    expect(pinces).toBeDefined();
    if (!pinces) return;
    expect(evaluateSpaulding(pinces, 'critic').correct).toBe(true);
    const wrong = evaluateSpaulding(pinces, 'nocritic');
    expect(wrong.correct).toBe(false);
    expect(wrong.message).toContain(SPAULDING_LABELS.critic);

    const endoscopi = INSTRUMENTS.find((i) => i.id === 'endoscopi');
    if (!endoscopi) return;
    expect(endoscopi.classification).toBe('semicritic');
    expect(evaluateSpaulding(endoscopi, 'semicritic').correct).toBe(true);
  });

  it('tots els instruments tenen explicació', () => {
    for (const inst of INSTRUMENTS) {
      expect(inst.explanation.length).toBeGreaterThan(15);
    }
  });
});

describe('cadena d’esterilització', () => {
  it('té 6 passos en l’ordre neteja → emmagatzematge', () => {
    expect(STERILIZATION_CHAIN.map((s) => s.id)).toEqual([
      'neteja',
      'esbandit',
      'inspeccio',
      'empaquetat',
      'autoclau',
      'emmagatzematge',
    ]);
  });

  it('accepta l’ordre correcte', () => {
    const res = evaluateChain(STERILIZATION_CHAIN.map((s) => s.id));
    expect(res.passed).toBe(true);
    expect(res.correctPositions).toBe(6);
  });

  it('rebutja un ordre amb passos intercanviats', () => {
    const ids = STERILIZATION_CHAIN.map((s) => s.id);
    const swapped = [ids[1], ids[0], ...ids.slice(2)];
    const res = evaluateChain(swapped);
    expect(res.passed).toBe(false);
    expect(res.correctPositions).toBeLessThan(6);
  });

  it('una seqüència incompleta no passa', () => {
    expect(evaluateChain(['neteja', 'esbandit']).passed).toBe(false);
  });
});

describe('controls de l’autoclau', () => {
  it('hi ha físic, químic i biològic', () => {
    expect(CONTROLS.map((c) => c.id)).toEqual(['fisic', 'quimic', 'biologic']);
  });

  it('el biològic valida la mort d’espores', () => {
    const biologic = CONTROLS.find((c) => c.id === 'biologic');
    expect(biologic?.validates.toLowerCase()).toContain('espores');
  });

  it('accepta l’assignació correcta i rebutja la incorrecta', () => {
    const ok: Record<ControlType, string> = {
      fisic: CONTROLS[0].validates,
      quimic: CONTROLS[1].validates,
      biologic: CONTROLS[2].validates,
    };
    expect(evaluateControls(ok).passed).toBe(true);

    const wrong = evaluateControls({
      fisic: CONTROLS[1].validates,
      quimic: CONTROLS[0].validates,
      biologic: CONTROLS[2].validates,
    });
    expect(wrong.passed).toBe(false);
    expect(wrong.correct).toBe(1);
  });
});

describe('tipus Spaulding', () => {
  it('les classes són les tres esperades', () => {
    const classes: SpauldingClass[] = ['critic', 'semicritic', 'nocritic'];
    expect(classes.map((c) => SPAULDING_LABELS[c]).join('|')).toBe('Crític|Semicrític|No crític');
  });
});
