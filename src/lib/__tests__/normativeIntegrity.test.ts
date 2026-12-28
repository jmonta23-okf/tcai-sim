import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { AI_AUDIT_CASES } from '../aiAuditCases';
import { BADGES } from '../badges';
import { DICTATION_CASES, SURFACES, TOOTH_STATES } from '../odontogram';
import {
  HAND_MOMENT_QUESTIONS,
  ISOLATION_SCENARIOS,
  PPE_STEP_LABELS,
} from '../ppeIsolation';
import { CONTROLS, INSTRUMENTS, SPAULDING_LABELS, STERILIZATION_CHAIN } from '../sterilization';
import { TRAP_CASES } from '../trapCases';
import { VITALS_CASES } from '../vitalsBalance';
import { WASTE_GROUPS, WASTE_ITEMS } from '../waste';

/** Tot el text del simulador (dades i configuració) en un sol blob. */
const ALL_TEXT = JSON.stringify({
  config: simulatorConfig,
  waste: { WASTE_GROUPS, WASTE_ITEMS },
  ppe: { HAND_MOMENT_QUESTIONS, ISOLATION_SCENARIOS, PPE_STEP_LABELS },
  vitals: VITALS_CASES,
  sterilization: { INSTRUMENTS, STERILIZATION_CHAIN, CONTROLS, SPAULDING_LABELS },
  odontogram: { DICTATION_CASES, SURFACES, TOOTH_STATES },
  trapCases: TRAP_CASES,
  aiAuditCases: AI_AUDIT_CASES,
  badges: BADGES,
});

describe('terminologia LOGSE pura', () => {
  it('zero terminologia LOE (MP, RA, CA) als textos del cicle', () => {
    const loeTokens = ALL_TEXT.match(/\b(MP|RA|CA)\d*\b/g) ?? [];
    expect(loeTokens).toEqual([]);
  });

  it('zero «Mòdul professional» ni «resultat d’aprenentatge»', () => {
    expect(ALL_TEXT.toLowerCase()).not.toContain('mòdul professional');
    expect(ALL_TEXT.toLowerCase()).not.toContain('resultats d’aprenentatge');
    expect(ALL_TEXT.toLowerCase()).not.toContain('resultat d’aprenentatge');
  });

  it('usa la terminologia LOGSE pròpia: Objectius Terminals, Línies Vermelles i Crèdits', () => {
    expect(simulatorConfig.modules.every((m) => Array.isArray(m.otTags))).toBe(true);
    expect(ALL_TEXT).toContain('Línia Vermella');
    expect(TRAP_CASES.every((c) => c.credit.startsWith('C'))).toBe(true);
  });

  it('el marc legal cita les normes LOGSE i sanitàries exigides', () => {
    const legal = simulatorConfig.legalFramework;
    for (const norm of [
      'Decret 203/1997',
      'DOGC núm. 2464',
      'RD 546/1995',
      'RD 558/1995',
      'Decret 27/1999',
      'DOGC núm. 2828',
      'Llei 41/2002',
      'LOPS 44/2003',
      'Decret 150/2017',
      'RIA (UE) 2024/1689',
      'art. 50',
    ]) {
      expect(legal).toContain(norm);
    }
  });

  it('incorpora les referències oficials obligatòries (inclosa ERC 2025)', () => {
    for (const needle of [
      'Decret 203/1997',
      'Decret 27/1999',
      'Llei 41/2002',
      'LOPS 44/2003',
      'ERC 2025',
    ]) {
      expect(ALL_TEXT).toContain(needle);
    }
  });
});

describe('confidencialitat: cap cas dels dossiers restringits', () => {
  const forbiddenNames = ['Joan Garcia', 'Dolors Pujol', 'Pere Riera', 'Rosa Navarro'];

  it('zero mencions als noms dels casos restringits', () => {
    const lower = ALL_TEXT.toLowerCase();
    for (const name of forbiddenNames) {
      expect(lower).not.toContain(name.toLowerCase());
    }
  });

  it('zero identificadors de cas M1–M4 ni J1–J3', () => {
    expect(ALL_TEXT.match(/\b(M[1-4]|J[1-3])\b/g) ?? []).toEqual([]);
  });

  it('tots els pacients i casos són genèrics i ficticis (Pacient 1–3)', () => {
    const text = JSON.stringify(VITALS_CASES);
    expect(text).toContain('Pacient 1');
    expect(text).toContain('Pacient 2');
    expect(text).toContain('Pacient 3');
  });
});

describe('RIA / OIA i privadesa', () => {
  it('la configuració declara l’art. 50 RIA i el node OKF TCAI-SIM-01', () => {
    expect(simulatorConfig.legalFramework).toContain('RIA');
    expect(simulatorConfig.okfNodeId).toBe('TCAI-SIM-01');
  });

  it('les insígnies són 7 i totes tenen mòdul i descripció', () => {
    expect(BADGES).toHaveLength(7);
    for (const badge of BADGES) {
      expect(badge.moduleId.length).toBeGreaterThan(0);
      expect(badge.description.length).toBeGreaterThan(20);
    }
  });
});
