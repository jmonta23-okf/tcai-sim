import { describe, expect, it } from 'vitest';
import { AI_AUDIT_CASES } from '../aiAuditCases';
import {
  AUDIT_VERIFIED_BY,
  STALE_AFTER_COURSE_2026_27,
  TRUST_LABELS,
  courseEndIso,
  isIsoDate,
  isValidIsoTimestamp,
  trustStatus,
  validateProvenance,
  type OkfProvenance,
} from '../okfGovernance';
import { TRAP_CASES } from '../trapCases';

const ref = {
  id: 'guies-salut',
  title: 'Guies de pràctica clínica',
  publisher: 'Generalitat de Catalunya',
  year: '2026',
  url: 'https://salutweb.gencat.cat/guies',
};

const base: OkfProvenance = {
  generated: { by: 'process:kai-sprint-1.1', at: '2026-12-28' },
  verified: { by: 'process:kai-audit', at: '2026-12-28', scope: 'contrast oficial' },
  staleAfter: '2027-06-30',
  sources: [ref],
};

describe('data ISO', () => {
  it('accepta dates reals i rebutja format o dates impossibles', () => {
    expect(isIsoDate('2027-06-30')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('30-06-2027')).toBe(false);
    expect(isIsoDate('2027-13-01')).toBe(false);
  });
});

describe('trustStatus (OKF v0.3)', () => {
  it('només és human-reviewed amb prefix human: i vigent', () => {
    const human: OkfProvenance = {
      ...base,
      verified: { ...base.verified!, by: 'human:josep-montana' },
    };
    expect(trustStatus(human, '2026-12-28')).toBe('human-reviewed');
    expect(trustStatus(human, '2027-06-30')).toBe('human-reviewed');
    expect(trustStatus({ ...base, verified: { ...base.verified!, by: 'process:something' } }, '2026-12-28')).toBe(
      'machine-confirmed'
    );
    expect(trustStatus({ ...base, verified: { ...base.verified!, by: 'human:altre' } }, '2027-07-01')).toBe(
      'stale'
    );
  });

  it('process:akai-audit és machine-confirmed i mai human-reviewed', () => {
    expect(trustStatus(base, '2026-12-28')).toBe('machine-confirmed');
    expect(trustStatus({ ...base, verified: { ...base.verified!, by: AUDIT_VERIFIED_BY } }, '2026-12-28')).toBe(
      'machine-confirmed'
    );
  });

  it('detecta stale si la data supera staleAfter', () => {
    expect(trustStatus(base, '2027-06-30')).toBe('machine-confirmed');
    expect(trustStatus(base, '2027-07-01')).toBe('stale');
    expect(
      trustStatus({ ...base, verified: { ...base.verified!, by: 'human:josep' } }, '2028-01-01')
    ).toBe('stale');
  });

  it('sense verified és unverified', () => {
    const noVerified: OkfProvenance = { generated: base.generated, staleAfter: base.staleAfter, sources: base.sources };
    expect(trustStatus(noVerified, '2026-12-28')).toBe('unverified');
  });

  it('té etiquetes llegibles per als quatre estats', () => {
    expect(TRUST_LABELS['human-reviewed']).toContain('Validat docent');
    expect(TRUST_LABELS['machine-confirmed']).toContain('Comprovació automàtica');
    expect(TRUST_LABELS.stale).toContain('Caducat');
    expect(TRUST_LABELS.unverified).toContain('Pendent');
  });
});

describe('procedència de tots els casos (OKF v0.3)', () => {
  const all = [
    ...TRAP_CASES.map((c) => ({ id: c.id, provenance: c.provenance, sources: c.references })),
    ...AI_AUDIT_CASES.map((c) => ({ id: c.id, provenance: c.provenance, sources: c.references })),
  ];

  it('hi ha 12 Trap Cases + 8 casos d’Audita la IA amb procedència', () => {
    expect(TRAP_CASES).toHaveLength(12);
    expect(AI_AUDIT_CASES).toHaveLength(8);
    expect(all).toHaveLength(20);
  });

  it('totes tenen una procedència vàlida amb staleAfter ISO real', () => {
    for (const { id, provenance } of all) {
      expect(validateProvenance(provenance), id).toEqual([]);
      expect(provenance.staleAfter).toBe(STALE_AFTER_COURSE_2026_27);
      expect(isIsoDate(provenance.staleAfter)).toBe(true);
    }
  });

  it('totes tenen fonts oficials (sources.length >= 1) coherents amb les referències', () => {
    for (const { id, provenance, sources } of all) {
      expect(provenance.sources.length, id).toBeGreaterThanOrEqual(1);
      expect(provenance.sources.map((r) => r.id)).toEqual(sources.map((r) => r.id));
    }
  });

  it('cap entrada no està falsament marcada com a human:', () => {
    for (const { id, provenance } of all) {
      expect(provenance.verified?.by, id).toBe(AUDIT_VERIFIED_BY);
      expect(provenance.verified?.by.startsWith('human:'), id).toBe(false);
      expect(trustStatus(provenance, '2026-12-28'), id).toBe('machine-confirmed');
    }
  });

  it('validateProvenance detecta errors en una procedència trencada', () => {
    const broken: OkfProvenance = {
      generated: { by: '', at: '2026-99-99' },
      verified: { by: 'human:x', at: 'avui', scope: '' },
      staleAfter: 'no-iso',
      sources: [],
    };
    expect(validateProvenance(broken).length).toBeGreaterThanOrEqual(5);
  });
});


describe('P1 · staleAfter dinàmic i timestamps ISO estrictes', () => {
  it('courseEndIso calcula la fi de curs segons el mes', () => {
    expect(courseEndIso('2026-07-01')).toBe('2027-06-30');
    expect(courseEndIso('2026-12-28')).toBe('2027-06-30');
    expect(courseEndIso('2027-01-15')).toBe('2027-06-30');
    expect(courseEndIso('2028-03-01')).toBe('2028-06-30');
  });

  it('isValidIsoTimestamp rebutja rollover de dates impossibles', () => {
    expect(isValidIsoTimestamp('2026-02-31T10:00:00Z')).toBe(false);
    expect(isValidIsoTimestamp('2026-13-01T10:00:00Z')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-28T10:00:00.000Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-28')).toBe(true);
  });

  it('declared-in-pack es reconeix i no compta com a human-reviewed', () => {
    const declared: OkfProvenance = {
      ...base,
      verified: { ...base.verified!, by: 'declared:human:docent' },
    };
    expect(trustStatus(declared, '2026-12-28')).toBe('declared-in-pack');
    expect(TRUST_LABELS['declared-in-pack']).toContain('Revisió declarada');
  });
});
