import { describe, expect, it } from 'vitest';
import { IMPORT_PENDING_BY, trustStatus } from '../okfGovernance';
import { parseCustomCasesJson } from '../customCasesSchema';

const TODAY = '2026-12-28';

const trapCase = {
  kind: 'trap-case',
  id: 'cas-nou-trap-1',
  title: 'Cas nou de prova',
  credit: 'C4',
  isRedLine: false,
  scenario: 'Un pacient et demana una cosa i tu has de decidir què fer segons el protocol.',
  options: ['Opció incorrecta A', 'Opció correcta B', 'Opció incorrecta C'],
  correctIndex: 1,
  explanation: 'La resposta correcta és la B perquè respecta el protocol i la seguretat.',
  referenceIds: ['guies-salut'],
};

const aiCase = {
  kind: 'ai-audit',
  id: 'cas-nou-audit-1',
  title: 'Auditoria nova de prova',
  credit: 'C7',
  scenario: 'Una IA de propòsit general respon amb una afirmació perillosa i tres de certes.',
  category: 'seguretat',
  statements: [
    { text: 'Afirmació certa u.', isFalse: false, explanation: 'És certa perquè sí.' },
    { text: 'Afirmació falsa i perillosa.', isFalse: true, critical: true, explanation: 'És falsa i perillosa.' },
    { text: 'Afirmació certa dos.', isFalse: false, explanation: 'És certa perquè també.' },
    { text: 'Afirmació certa tres.', isFalse: false, explanation: 'És certa perquè clar.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa i classificar-la com a seguretat.',
  referenceIds: ['guies-salut', 'llei-41-2002'],
};

const wrap = (cases: unknown[]): string => JSON.stringify({ okf_version: '0.3', cases });

describe('parseCustomCasesJson · casos vàlids', () => {
  it('accepta un Trap Case vàlid i força la procedència pendent', () => {
    const res = parseCustomCasesJson(wrap([trapCase]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.bundle.trapCases).toHaveLength(1);
    expect(res.bundle.aiAuditCases).toHaveLength(0);
    const c = res.bundle.trapCases[0];
    expect(c.id).toBe('cas-nou-trap-1');
    expect(c.references.map((r) => r.id)).toEqual(['guies-salut']);
    expect(c.provenance.verified).toBeUndefined();
    expect(c.provenance.generated.by).toBe(IMPORT_PENDING_BY);
    expect(trustStatus(c.provenance, '2026-12-28')).toBe('unverified');
    expect(trustStatus(c.provenance, TODAY)).toBe('unverified');
    expect(c.provenance.staleAfter).toBe('2027-06-30');
  });

  it('accepta un cas d’«Audita la IA» vàlid', () => {
    const res = parseCustomCasesJson(wrap([aiCase]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.bundle.aiAuditCases).toHaveLength(1);
    const c = res.bundle.aiAuditCases[0];
    expect(c.category).toBe('seguretat');
    expect(c.statements).toHaveLength(4);
    expect(c.statements[1].critical).toBe(true);
    expect(c.provenance.verified).toBeUndefined();
    expect(c.provenance.generated.by).toBe(IMPORT_PENDING_BY);
    expect(trustStatus(c.provenance, '2026-12-28')).toBe('unverified');
    expect(c.references.map((r) => r.id)).toEqual(['guies-salut', 'llei-41-2002']);
  });

  it('accepta un sol objecte de cas i una llista directa', () => {
    expect(parseCustomCasesJson(JSON.stringify(trapCase), TODAY).ok).toBe(true);
    expect(parseCustomCasesJson(JSON.stringify([trapCase, aiCase]), TODAY).ok).toBe(true);
  });
});

describe('parseCustomCasesJson · JSON invàlid o incomplet', () => {
  it('rebutja JSON corrupte', () => {
    const res = parseCustomCasesJson('{ no és json', TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors[0]).toContain('JSON vàlid');
  });

  it('rebutja un cas sense camps obligatoris', () => {
    const res = parseCustomCasesJson(wrap([{ kind: 'trap-case', id: 'incomplet' }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.length).toBeGreaterThan(3);
      expect(res.errors.join(' ')).toContain('title');
    }
  });

  it('rebutja una llista de casos buida', () => {
    expect(parseCustomCasesJson(wrap([]), TODAY).ok).toBe(false);
  });

  it('rebutja un correctIndex fora de 0–2 i unes opcions que no siguin 3', () => {
    const res = parseCustomCasesJson(
      wrap([{ ...trapCase, correctIndex: 5, options: ['a', 'b'] }]),
      TODAY
    );
    expect(res.ok).toBe(false);
  });

  it('rebutja un cas d’auditoria amb 0 o 3 afirmacions falses', () => {
    const zeroFalse = {
      ...aiCase,
      statements: aiCase.statements.map((s) => ({ ...s, isFalse: false })),
    };
    expect(parseCustomCasesJson(wrap([zeroFalse]), TODAY).ok).toBe(false);

    const threeFalse = {
      ...aiCase,
      statements: aiCase.statements.map((s, i) => ({ ...s, isFalse: i < 3 })),
    };
    expect(parseCustomCasesJson(wrap([threeFalse]), TODAY).ok).toBe(false);
  });

  it('rebutja una referència desconeguda', () => {
    const res = parseCustomCasesJson(wrap([{ ...trapCase, referenceIds: ['decret-inventat'] }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('decret-inventat');
  });

  it('rebutja un id que ja existeix al simulador', () => {
    const res = parseCustomCasesJson(wrap([{ ...trapCase, id: 'risc-autolitic' }]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('ja existeix');
  });

  it('rebutja ids repetits dins el mateix fitxer', () => {
    const res = parseCustomCasesJson(wrap([trapCase, trapCase]), TODAY);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.join(' ')).toContain('repetit');
  });
});

describe('parseCustomCasesJson · no es pot falsificar la revisió humana', () => {
  it('ignora qualsevol verified human: que vingui al JSON i força process:teacher-import-pending', () => {
    const forged = {
      ...trapCase,
      verified: { by: 'human:josep-montana', at: '2026-12-28', scope: 'revisat' },
      provenance: {
        generated: { by: 'human:josep-montana', at: '2026-12-28' },
        verified: { by: 'human:josep-montana', at: '2026-12-28', scope: 'revisat' },
        staleAfter: '2099-12-31',
        sources: [],
      },
      staleAfter: '2099-12-31',
    };
    const res = parseCustomCasesJson(wrap([forged]), TODAY);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const p = res.bundle.trapCases[0].provenance;
    expect(p.verified).toBeUndefined();
    expect(p.generated.by).toBe(IMPORT_PENDING_BY);
    expect(p.staleAfter).toBe('2027-06-30');
    expect(trustStatus(p, TODAY)).toBe('unverified');
  });
});
