/**
 * classroomWorkflow.test.ts — recorregut complet Docent ↔ Alumne de TCAI-SIM:
 * importació de casos, revisió humana, paquet d'aula, Línia Vermella persistent,
 * reintents, esdeveniments de sistema, insígnies per varietat, Pànic RGPD que
 * preserva l'offline i CSV segur amb NIA.
 */

import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { elapsedMs } from '../actionLogger';
import {
  AI_AUDIT_CASES,
  AI_AUDIT_PASS_THRESHOLD,
  mergeAiAuditCases,
  type AiAuditCase,
} from '../aiAuditCases';
import { isGradableLog, normalizeEventType } from '../analytics';
import {
  attemptStore,
  createAttemptStore,
  hasActiveRedLine,
  nextAttemptState,
  type StorageLike,
} from '../attemptStore';
import { evaluateBadges } from '../badges';
import {
  buildClassroomPack,
  parseClassroomPackJson,
  parseCustomCasesJson,
} from '../customCasesSchema';
import { createCustomCasesStore } from '../customCasesStore';
import { computeEvidence, type ModuleDescriptor } from '../evidence';
import {
  buildAggregatedCsv,
  createExportPayload,
  csvCell,
  parseExportJson,
  type ActionLog,
} from '../exportSchema';
import { SAMPLE_REFERENCE_ID_FALLBACK } from './testHelpers';
import {
  STALE_AFTER_COURSE_2026_27,
  TRUST_LABELS,
  isHumanReviewed,
  trustStatus,
} from '../okfGovernance';
import {
  APP_SHELL_CACHE_PREFIX,
  USER_DATA_CACHE_PREFIX,
  clearCachesSafe,
  executePanicRgpd,
  type PanicEnv,
} from '../panicRgpd';
import { TRAP_CASES, mergeTrapCases, type TrapCase } from '../trapCases';

const REF_ID = SAMPLE_REFERENCE_ID_FALLBACK();

const MODULES: ModuleDescriptor[] = [
  { id: 'demo', label: 'Activitat d’exemple' },
  { id: 'audit-ai', label: 'Audita la IA' },
  { id: 'trap-cases', label: 'Trap Cases' },
];

function makeStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const log = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'audit-ai',
  action: 'ai_audit_case',
  caseId: 'cas-1',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1200,
  ...over,
});

const trapInput = {
  kind: 'trap-case',
  id: 'cas-docent-trap',
  title: 'Cas trap importat pel docent',
  credit: 'C1',
  isRedLine: true,
  lvTag: 'LV',
  scenario: 'Situació fictícia importada per provar el circuit docent → alumne de TCAI-SIM.',
  options: ['Opció A incorrecta', 'Opció B correcta', 'Opció C incorrecta'],
  correctIndex: 1,
  explanation: 'La resposta correcta és la B perquè respecta la Línia Vermella del cas.',
  referenceIds: [REF_ID],
};

const aiInput = {
  kind: 'ai-audit',
  id: 'cas-docent-ai',
  title: 'Cas IA importat pel docent',
  credit: 'C4',
  scenario: 'Una IA de propòsit general respon amb una afirmació falsa i tres de certes.',
  category: 'normativa',
  statements: [
    { text: 'Afirmació certa u del cas.', isFalse: false, explanation: 'És certa segons la norma.' },
    {
      text: 'Afirmació falsa del cas.',
      isFalse: true,
      critical: true,
      explanation: 'És falsa i perillosa segons la norma.',
    },
    { text: 'Afirmació certa dos del cas.', isFalse: false, explanation: 'És certa segons la norma.' },
    { text: 'Afirmació certa tres del cas.', isFalse: false, explanation: 'És certa segons la norma.' },
  ],
  explanation: 'Cal detectar l’afirmació falsa del cas i classificar-la correctament.',
  referenceIds: [REF_ID],
};

describe('circuit complet Docent ↔ Alumne', () => {
  it('1–3 · importar (unverified) → revisar → exportar paquet → alumne el carrega com a validat', () => {
    const storage = makeStorage();
    const store = createCustomCasesStore(storage, () => '2026-12-28T10:00:00.000Z');

    // 1. Importació: tots dos tipus de cas queden pendents de revisió
    const imported = parseCustomCasesJson(
      JSON.stringify({ cases: [trapInput, aiInput] }),
      '2026-12-28'
    );
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const afterImport = store.add(imported.bundle);
    expect(afterImport.trapCases).toHaveLength(1);
    expect(afterImport.aiAuditCases).toHaveLength(1);
    for (const c of [...afterImport.trapCases, ...afterImport.aiAuditCases]) {
      expect(trustStatus(c.provenance, '2026-12-28')).toBe('unverified');
      expect(c.provenance.verified).toBeUndefined();
      expect(c.provenance.staleAfter).toBe(STALE_AFTER_COURSE_2026_27);
    }
    expect(TRUST_LABELS.unverified).toBe('⏳ Pendent de revisió docent');

    // 2. «He revisat aquest cas»
    const reviewed = store.review('cas-docent-trap', 'm.garcia');
    const trapReviewed = reviewed.trapCases[0];
    expect(trapReviewed.provenance.verified?.by).toBe('human:m.garcia');
    expect(isHumanReviewed(trapReviewed.provenance)).toBe(true);
    expect(trustStatus(trapReviewed.provenance, '2026-12-28')).toBe('human-reviewed');
    expect(TRUST_LABELS['human-reviewed']).toBe('✓ Validat docent');

    const bothReviewed = store.review('cas-docent-ai', 'docent');
    expect(isHumanReviewed(bothReviewed.aiAuditCases[0].provenance)).toBe(true);

    // Re-importar el mateix cas el torna a unverified
    const reimported = store.add(imported.bundle);
    expect(trustStatus(reimported.trapCases[0].provenance, '2026-12-28')).toBe('unverified');

    // 3. Revisat de nou i exportat el paquet d'aula
    store.review('cas-docent-trap', 'docent');
    const finalBundle = store.review('cas-docent-ai', 'docent');
    const pack = buildClassroomPack(finalBundle, {
      title: 'Paquet de prova TCAI',
      createdAt: '2026-12-28T10:05:00.000Z',
    });
    expect(pack.schemaVersion).toBe(1);
    expect(pack.cases).toHaveLength(2);
    expect(pack.cases.every((c) => c.review?.by === 'human:docent')).toBe(true);

    // L'alumne el carrega (sense PIN): els casos apareixen com a validats
    const loaded = parseClassroomPackJson(JSON.stringify(pack), '2026-12-28');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.pack.trapCases).toHaveLength(1);
    expect(loaded.pack.aiAuditCases).toHaveLength(1);
    expect(loaded.pack.reviewedCount).toBe(2);
    expect(loaded.pack.pendingCount).toBe(0);
    expect(loaded.pack.warnings).toEqual([]);
    expect(loaded.pack.trapCases[0].provenance.verified?.by).toBe('declared:human:docent');
    expect(
      trustStatus(loaded.pack.trapCases[0].provenance, '2026-12-28')
    ).toBe('declared-in-pack');
    expect(
      trustStatus(loaded.pack.aiAuditCases[0].provenance, '2026-12-28')
    ).toBe('declared-in-pack');

    // Els casos s'integren a les llistes de les estacions 6 i 7
    const traps = mergeTrapCases(TRAP_CASES, [], loaded.pack.trapCases);
    const audits = mergeAiAuditCases(AI_AUDIT_CASES, [], loaded.pack.aiAuditCases);
    expect(traps.some((c) => c.id === 'cas-docent-trap')).toBe(true);
    expect(audits.some((c) => c.id === 'cas-docent-ai')).toBe(true);
  });

  it('un paquet amb casos pendents avisa i els deixa unverified; signatura invàlida es degrada', () => {
    const imported = parseCustomCasesJson(JSON.stringify(aiInput), '2026-12-28');
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    const pendingCase = imported.bundle.aiAuditCases[0] as AiAuditCase;
    expect(trustStatus(pendingCase.provenance, '2026-12-28')).toBe('unverified');

    const pack = buildClassroomPack(
      { trapCases: [], aiAuditCases: [pendingCase] },
      { title: 'Paquet pendent', createdAt: '2026-12-28T10:05:00.000Z' }
    );
    expect(pack.cases[0].review).toBeUndefined();

    const loaded = parseClassroomPackJson(JSON.stringify(pack), '2026-12-28');
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.pack.pendingCount).toBe(1);
    expect(loaded.pack.reviewedCount).toBe(0);
    expect(loaded.pack.warnings.join(' ')).toContain('pendent');
    expect(trustStatus(loaded.pack.aiAuditCases[0].provenance, '2026-12-28')).toBe('unverified');

    const tampered = JSON.parse(JSON.stringify(pack)) as { cases: { review?: unknown }[] };
    tampered.cases[0].review = { by: 'human:x', at: 'no-iso' };
    const degraded = parseClassroomPackJson(JSON.stringify(tampered), '2026-12-28');
    expect(degraded.ok).toBe(true);
    if (degraded.ok) {
      expect(trustStatus(degraded.pack.aiAuditCases[0].provenance, '2026-12-28')).toBe(
        'unverified'
      );
      expect(degraded.pack.warnings.join(' ')).toContain('signatura');
    }
    expect(parseClassroomPackJson('{ no és json', '2026-12-28').ok).toBe(false);
    expect(
      parseClassroomPackJson(JSON.stringify({ schemaVersion: 2, cases: [] }), '2026-12-28').ok
    ).toBe(false);
  });
});

describe('avaluació fiable, Línia Vermella persistent i durada real', () => {
  it('el primer intent mesura una durada > 0 ms i els esdeveniments de sistema no compten', () => {
    expect(elapsedMs(1000, 1000)).toBe(1);
    expect(elapsedMs(1000, 1400)).toBe(400);
    expect(normalizeEventType({ action: 'module_complete' })).toBe('system_event');
    expect(normalizeEventType({ action: 'station_retry' })).toBe('system_event');
    expect(normalizeEventType({ action: 'red_line' })).toBe('system_event');
    expect(normalizeEventType({ action: 'trap_answer' })).toBe('graded_attempt');
    expect(isGradableLog({ action: 'module_complete' })).toBe(false);
  });

  it('Línia Vermella persistent en remuntar + reintent = 50 %, isRetry i durada > 0', () => {
    const storage = makeStorage();
    const first = createAttemptStore(storage).recordAttempt('A07', 'cas-docent-trap', {
      passed: false,
      redLine: true,
    });
    expect(first.isRetry).toBe(false);

    // Canvi de pestanya / recàrrega: mateix storage, nou magatzem
    const remounted = createAttemptStore(storage);
    const persisted = remounted.get('A07', 'cas-docent-trap');
    expect(hasActiveRedLine(persisted)).toBe(true);

    const retry = remounted.recordAttempt('A07', 'cas-docent-trap', {
      passed: true,
      redLine: false,
    });
    expect(retry.isRetry).toBe(true);
    expect(retry.attemptNumber).toBe(2);
    expect(hasActiveRedLine(retry.state)).toBe(false);

    const logs: ActionLog[] = [
      log({
        studentId: 'A07',
        moduleId: 'trap-cases',
        action: 'trap_answer',
        caseId: 'cas-docent-trap',
        isError: true,
        isRetry: false,
        durationMs: elapsedMs(1000, 1000),
      }),
      log({
        studentId: 'A07',
        moduleId: 'trap-cases',
        action: 'trap_answer',
        caseId: 'cas-docent-trap',
        isError: false,
        isRetry: true,
        durationMs: elapsedMs(2000, 3500),
        timestamp: '2026-12-01T10:01:00.000Z',
      }),
      log({
        studentId: 'A07',
        moduleId: 'trap-cases',
        action: 'red_line',
        caseId: 'cas-docent-trap',
        isError: true,
        timestamp: '2026-12-01T09:59:00.000Z',
      }),
      log({
        studentId: 'A07',
        moduleId: 'trap-cases',
        action: 'module_complete',
        caseId: undefined,
        timestamp: '2026-12-01T10:02:00.000Z',
      }),
    ];
    expect(logs[0].durationMs).toBeGreaterThan(0);
    expect(logs[1].durationMs).toBe(1500);

    const ev = computeEvidence(logs, MODULES);
    expect(ev.gradedAttempts).toBe(2);
    expect(ev.accuracyPct).toBe(50);
    expect(ev.retries).toBe(1);
    expect(ev.redLines).toBe(1);
  });

  it('nextAttemptState resol la LV només amb un intent posterior superat', () => {
    const s1 = nextAttemptState(undefined, { passed: false, redLine: true }, '2026-12-01T10:00:00.000Z');
    expect(s1.attempts).toBe(1);
    expect(hasActiveRedLine(s1)).toBe(true);
    const s2 = nextAttemptState(s1, { passed: true, redLine: false }, '2026-12-01T10:01:00.000Z');
    expect(s2.attempts).toBe(2);
    expect(hasActiveRedLine(s2)).toBe(false);
  });
});

describe('insígnies: no es desbloquegen repetint el mateix cas', () => {
  it('10 passades del mateix cas d’Audita la IA no donen Auditor/a Crític/a', () => {
    const repeated: ActionLog[] = Array.from({ length: 10 }, (_, i) =>
      log({
        moduleId: 'audit-ai',
        action: 'ai_audit_case',
        caseId: AI_AUDIT_CASES[0].id,
        details: `${AI_AUDIT_CASES[0].id}:pass:ok`,
        timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`,
      })
    );
    expect(
      evaluateBadges({ evidence: computeEvidence(repeated, MODULES), logs: repeated })[
        'ai-auditor'
      ]
    ).toBe(false);
  });

  it('6 casos diferents superats sense LV donen Auditor/a Crític/a', () => {
    const distinct: ActionLog[] = AI_AUDIT_CASES.slice(0, AI_AUDIT_PASS_THRESHOLD).map((c, i) =>
      log({
        moduleId: 'audit-ai',
        action: 'ai_audit_case',
        caseId: c.id,
        details: `${c.id}:pass:ok`,
        timestamp: `2026-12-01T11:0${i}:00.000Z`,
      })
    );
    expect(
      evaluateBadges({ evidence: computeEvidence(distinct, MODULES), logs: distinct })[
        'ai-auditor'
      ]
    ).toBe(true);
  });

  it('una Línia Vermella posterior bloqueja la insígnia fins que el cas es resol', () => {
    const base: ActionLog[] = AI_AUDIT_CASES.slice(0, AI_AUDIT_PASS_THRESHOLD).map((c, i) =>
      log({
        moduleId: 'audit-ai',
        action: 'ai_audit_case',
        caseId: c.id,
        details: `${c.id}:pass:ok`,
        timestamp: `2026-12-01T11:0${i}:00.000Z`,
      })
    );
    const withLv: ActionLog[] = [
      ...base,
      log({
        moduleId: 'audit-ai',
        action: 'red_line',
        caseId: 'cas-nou-lv',
        details: 'cas-nou-lv:error_critic',
        isError: true,
        timestamp: '2026-12-01T11:59:00.000Z',
      }),
    ];
    expect(
      evaluateBadges({ evidence: computeEvidence(withLv, MODULES), logs: withLv })['ai-auditor']
    ).toBe(false);

    const resolved: ActionLog[] = [
      ...withLv,
      log({
        moduleId: 'audit-ai',
        action: 'ai_audit_case',
        caseId: 'cas-nou-lv',
        details: 'cas-nou-lv:pass:ok',
        timestamp: '2026-12-01T12:05:00.000Z',
      }),
    ];
    expect(
      evaluateBadges({ evidence: computeEvidence(resolved, MODULES), logs: resolved })[
        'ai-auditor'
      ]
    ).toBe(true);
  });
});

describe('Pànic RGPD i CSV segur', () => {
  it('clearCachesSafe esborra només les cachés d’usuari, mai l’app-shell del SW', async () => {
    const keys = [`${APP_SHELL_CACHE_PREFIX}abc123`, `${USER_DATA_CACHE_PREFIX}-tmp`, 'altra-cosa'];
    const deleted: string[] = [];
    const fakeCache = {
      keys: async () => [...keys],
      delete: async (key: string) => {
        deleted.push(key);
        return true;
      },
    };
    const removed = await clearCachesSafe([], fakeCache);
    expect(removed).toBe(1);
    expect(deleted).toEqual([`${USER_DATA_CACHE_PREFIX}-tmp`]);
    expect(deleted).not.toContain(`${APP_SHELL_CACHE_PREFIX}abc123`);
  });

  it('executePanicRgpd esborra dades locals i preserva la caché del Service Worker', async () => {
    const appCache = `${APP_SHELL_CACHE_PREFIX}offline-1`;
    const env: PanicEnv = {
      deleteDatabase: async () => undefined,
      clearLocalStorage: () => undefined,
      clearSessionStorage: () => undefined,
      clearCaches: () =>
        clearCachesSafe([], {
          keys: async () => [appCache],
          delete: async () => true,
        }),
    };
    const report = await executePanicRgpd(env);
    expect(report.indexedDb).toBe(true);
    expect(report.localStorage).toBe(true);
    expect(report.sessionStorage).toBe(true);
    expect(report.cachesDeleted).toBe(0);
  });

  it('csvCell neutralitza fórmules i buildAggregatedCsv resol el NIA des del mapa local', () => {
    expect(csvCell('=CMD')).toBe("'=CMD");
    expect(csvCell('+SUM(A1)')).toBe("'+SUM(A1)");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@foo')).toBe("'@foo");
    expect(csvCell('\tx')).toBe("'\tx");
    expect(csvCell('text normal')).toBe('text normal');

    const payload = createExportPayload({
      studentId: 'A07',
      course: 'C1',
      reflection: '=CMD',
      logs: [
        log({ studentId: 'A07', moduleId: 'audit-ai', caseId: 'cas-docent-ai', isError: true }),
        log({
          studentId: 'A07',
          moduleId: 'audit-ai',
          caseId: 'cas-docent-ai',
          isError: false,
          isRetry: true,
          timestamp: '2026-12-01T10:01:00.000Z',
        }),
      ],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    const imported = parseExportJson(JSON.stringify(payload));
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;

    const aliasToNiaMap: Record<string, string> = { A07: 'NIA-777' };
    const csv = buildAggregatedCsv([imported.payload], new Date('2026-12-01T10:10:00.000Z'), {
      niaByAlias: aliasToNiaMap,
      includeNia: true,
    });
    expect(csv).toContain('Codi;NIA;Curs;Etiquetes;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(csv).toContain("A07;NIA-777;C1;;2;1;1;'=CMD;1,2");
    expect(csv).toContain('Modul;Etiquetes;Intents;Errors;Precisio_%;Temps_mitja_s');
    expect(csv).toContain('audit-ai;;2;1;50,0;1,2');
  });

  it('attemptStore del mòdul és accessible i buit per a un alumne nou', () => {
    expect(attemptStore.get('ALUMNE-NOU', 'cas-x')).toBeUndefined();
    expect(simulatorConfig.id).toBe('tcai-sim');
    const trap: TrapCase = { ...(TRAP_CASES[0] as TrapCase) };
    expect(trap.id.length).toBeGreaterThan(0);
  });
});
