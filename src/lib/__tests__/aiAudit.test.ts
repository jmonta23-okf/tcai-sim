import { describe, expect, it } from 'vitest';
import {
  AI_AUDIT_CASES,
  AI_AUDIT_PASS_THRESHOLD,
  AI_ERROR_CATEGORIES,
  evaluateAiAudit,
  evaluateAiAuditSession,
  type AiAuditCase,
} from '../aiAuditCases';
import { BADGES, evaluateBadges, getBadgeStatuses } from '../badges';
import { computeEvidence, type ModuleDescriptor } from '../evidence';
import type { ActionLog } from '../exportSchema';

const MODULES: ModuleDescriptor[] = [
  { id: 'audit-ai', label: 'Audita la IA' },
  { id: 'residus', label: 'Residus' },
];

describe('catàleg d’«Audita la IA»', () => {
  it('hi ha 8 casos nous, amb id únic', () => {
    expect(AI_AUDIT_CASES).toHaveLength(8);
    expect(new Set(AI_AUDIT_CASES.map((c) => c.id)).size).toBe(8);
  });

  it('cada cas té 4 afirmacions amb 1–2 falses, explicacions i com a mínim una font oficial', () => {
    for (const c of AI_AUDIT_CASES) {
      expect(c.statements).toHaveLength(4);
      const falseCount = c.statements.filter((s) => s.isFalse).length;
      expect(falseCount).toBeGreaterThanOrEqual(1);
      expect(falseCount).toBeLessThanOrEqual(2);
      expect(new Set(c.statements.map((s) => s.id)).size).toBe(4);
      for (const s of c.statements) {
        expect(s.text.length).toBeGreaterThan(10);
        expect(s.explanation.length).toBeGreaterThan(10);
      }
      expect(c.references.length).toBeGreaterThanOrEqual(1);
      for (const ref of c.references) {
        expect(ref.url?.startsWith('https://')).toBe(true);
      }
      expect(c.scenario.length).toBeGreaterThan(20);
      expect(c.explanation.length).toBeGreaterThan(20);
    }
  });

  it('les categories són les quatre previstes i n’hi ha d’utilitzar-ne com a mínim tres', () => {
    const ids = AI_ERROR_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(['seguretat', 'normativa', 'intrusisme', 'concepte']);
    const used = new Set(AI_AUDIT_CASES.map((c) => c.category));
    expect(used.size).toBeGreaterThanOrEqual(3);
    for (const c of AI_AUDIT_CASES) expect(ids).toContain(c.category);
  });

  it('hi ha errors crítics marcats (per a la Línia Vermella)', () => {
    const critical = AI_AUDIT_CASES.flatMap((c) => c.statements.filter((s) => s.isFalse && s.critical));
    expect(critical.length).toBeGreaterThanOrEqual(4);
  });
});

describe('evaluateAiAudit', () => {
  const caseData: AiAuditCase = AI_AUDIT_CASES[0];
  const falseIds = caseData.statements.filter((s) => s.isFalse).map((s) => s.id);

  it('marcar les falses i la categoria correcta dona 100 % i passed', () => {
    const res = evaluateAiAudit(caseData, falseIds, caseData.category);
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);
    expect(res.redLine).toBe(false);
    expect(res.missed).toEqual([]);
    expect(res.falsePositives).toEqual([]);
    expect(res.correctSelected).toBe(falseIds.length);
    expect(res.categoryCorrect).toBe(true);
  });

  it('deixar passar una falsa crítica és Línia Vermella i no passa', () => {
    const res = evaluateAiAudit(caseData, [], caseData.category);
    expect(res.passed).toBe(false);
    expect(res.missed.length).toBe(falseIds.length);
    expect(res.redLine).toBe(true);
    expect(res.correctSelected).toBe(0);
  });

  it('marcar una afirmació certa com a falsa compta com a fals positiu', () => {
    const trueStatement = caseData.statements.find((s) => !s.isFalse);
    expect(trueStatement).toBeDefined();
    if (!trueStatement) return;
    const res = evaluateAiAudit(caseData, [...falseIds, trueStatement.id], caseData.category);
    expect(res.passed).toBe(false);
    expect(res.falsePositives).toHaveLength(1);
    expect(res.score).toBeLessThan(100);
  });

  it('equivocar la categoria penalitza la puntuació i no dona el cas per superat', () => {
    const wrongCategory = AI_ERROR_CATEGORIES.find((c) => c.id !== caseData.category)?.id;
    expect(wrongCategory).toBeDefined();
    if (!wrongCategory) return;
    const res = evaluateAiAudit(caseData, falseIds, wrongCategory);
    expect(res.passed).toBe(false);
    expect(res.categoryCorrect).toBe(false);
    expect(res.score).toBe(80);
  });

  it('la puntuació és 0 si no s’encerta res', () => {
    const res = evaluateAiAudit(caseData, [], 'concepte');
    expect(res.score).toBe(0);
  });
});

describe('evaluateAiAuditSession', () => {
  const ok = Object.fromEntries(AI_AUDIT_CASES.map((c) => [c.id, { passed: true, redLine: false }]));

  it('amb 8 casos superats i cap LV → passed', () => {
    const res = evaluateAiAuditSession(ok);
    expect(res.passed).toBe(true);
    expect(res.passedCases).toBe(8);
    expect(res.redLineCases).toEqual([]);
  });

  it('el llindar és 6 casos superats', () => {
    expect(AI_AUDIT_PASS_THRESHOLD).toBe(6);
    const six = Object.fromEntries(
      AI_AUDIT_CASES.map((c, i) => [c.id, { passed: i < 6, redLine: false }])
    );
    expect(evaluateAiAuditSession(six).passed).toBe(true);
    const five = Object.fromEntries(
      AI_AUDIT_CASES.map((c, i) => [c.id, { passed: i < 5, redLine: false }])
    );
    expect(evaluateAiAuditSession(five).passed).toBe(false);
  });

  it('una Línia Vermella suspèn la sessió encara que hi hagi 7 superats', () => {
    const withLv = { ...ok, [AI_AUDIT_CASES[1].id]: { passed: true, redLine: true } };
    const res = evaluateAiAuditSession(withLv);
    expect(res.passed).toBe(false);
    expect(res.redLineCases).toContain(AI_AUDIT_CASES[1].id);
  });
});

describe('7a insígnia: Auditor/a Crític/a (ai-auditor)', () => {
  const log = (over: Partial<ActionLog> = {}): ActionLog => ({
    studentId: 'A01',
    moduleId: 'audit-ai',
    action: 'ai_audit_case',
    timestamp: '2026-12-01T10:00:00.000Z',
    ...over,
  });

  it('la insígnia existeix i és la setena', () => {
    expect(BADGES).toHaveLength(7);
    const badge = BADGES.find((b) => b.id === 'ai-auditor');
    expect(badge).toBeDefined();
    expect(badge?.moduleId).toBe('audit-ai');
    expect(badge?.title).toBe('Auditor/a Crític/a');
  });

  it('es desbloqueja amb 6 casos superats sense cap Línia Vermella', () => {
    const logs: ActionLog[] = AI_AUDIT_CASES.slice(0, 6).map((c, i) =>
      log({ details: `${c.id}:pass:ok`, timestamp: `2026-12-01T10:0${i}:00.000Z` })
    );
    const ev = computeEvidence(logs, MODULES);
    expect(evaluateBadges({ evidence: ev, logs })['ai-auditor']).toBe(true);
    expect(getBadgeStatuses({ evidence: ev, logs: logs }).find((b) => b.id === 'ai-auditor')?.unlocked).toBe(true);
  });

  it('amb 5 casos superats o amb una Línia Vermella no es desbloqueja', () => {
    const five = AI_AUDIT_CASES.slice(0, 5).map((c, i) =>
      log({ details: `${c.id}:pass:ok`, timestamp: `2026-12-01T10:0${i}:00.000Z` })
    );
    expect(evaluateBadges({ evidence: computeEvidence(five, MODULES), logs: five })['ai-auditor']).toBe(false);

    const withLv: ActionLog[] = [
      ...AI_AUDIT_CASES.slice(0, 6).map((c, i) =>
        log({ details: `${c.id}:pass:ok`, timestamp: `2026-12-01T10:0${i}:00.000Z` })
      ),
      log({ action: 'red_line', isError: true, details: 'mpoc-o2:error_critic', timestamp: '2026-12-01T10:09:00.000Z' }),
    ];
    expect(evaluateBadges({ evidence: computeEvidence(withLv, MODULES), logs: withLv })['ai-auditor']).toBe(false);
  });

  it('els casos fallats no compten com a superats', () => {
    const logs: ActionLog[] = AI_AUDIT_CASES.slice(0, 8).map((c, i) =>
      log({
        details: `${c.id}:${i < 6 ? 'pass' : 'fail'}:ok`,
        timestamp: `2026-12-01T10:0${i}:00.000Z`,
        isError: i >= 6,
      })
    );
    expect(evaluateBadges({ evidence: computeEvidence(logs, MODULES), logs: logs })['ai-auditor']).toBe(true);

    const onlyFive: ActionLog[] = AI_AUDIT_CASES.slice(0, 6).map((c, i) =>
      log({
        details: `${c.id}:${i < 5 ? 'pass' : 'fail'}:ok`,
        timestamp: `2026-12-01T10:0${i}:00.000Z`,
        isError: i >= 5,
      })
    );
    expect(evaluateBadges({ evidence: computeEvidence(onlyFive, MODULES), logs: onlyFive })['ai-auditor']).toBe(false);
  });
});
