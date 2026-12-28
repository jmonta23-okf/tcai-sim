import { describe, expect, it } from 'vitest';
import type { ActionLog } from '../exportSchema';
import { MODULE_COMPLETE_ACTION, computeEvidence, type ModuleDescriptor } from '../evidence';
import { BADGES, evaluateBadges, getBadgeStatuses } from '../badges';
import { redLineCases } from '../trapCases';

const stationItems = (moduleId: string, prefix: string, n = 3): ActionLog[] =>
  Array.from({ length: n }, (_, i) =>
    log({
      moduleId,
      action: `${moduleId}_item`,
      caseId: `${prefix}-${i + 1}`,
      details: `${prefix}-${i + 1}:ok`,
      timestamp: `2026-12-01T10:0${i}:00.000Z`,
    })
  );

const MODULES: ModuleDescriptor[] = [
  { id: 'residus', label: 'Residus' },
  { id: 'mans-epi', label: 'Mans i EPI' },
  { id: 'constants', label: 'Constants' },
  { id: 'esterilitzacio', label: 'Esterilització' },
  { id: 'odontograma', label: 'Odontograma' },
  { id: 'trap-cases', label: 'Trap Cases' },
];

const log = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'residus',
  action: 'demo_check',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1000,
  ...over,
});

describe('computeEvidence', () => {
  it('calcula accions, errors, precisió i durada real per mòdul', () => {
    const logs: ActionLog[] = [
      log({ durationMs: 1000 }),
      log({ action: 'demo_check_2', timestamp: '2026-12-01T10:00:05.000Z', durationMs: 3000 }),
      {
        studentId: 'A01',
        moduleId: 'residus',
        action: 'demo_error',
        timestamp: '2026-12-01T10:00:10.000Z',
        isError: true,
      },
    ];
    const ev = computeEvidence(logs, MODULES);

    expect(ev.totalActions).toBe(3);
    expect(ev.totalErrors).toBe(1);
    expect(ev.accuracyPct).toBeCloseTo(66.7, 1);
    expect(ev.meanDurationMs).toBe(2000);
    expect(ev.modules).toHaveLength(6);

    const demo = ev.modules.find((m) => m.moduleId === 'residus');
    expect(demo?.actions).toBe(3);
    expect(demo?.errors).toBe(1);
    expect(demo?.students).toBe(1);
    expect(demo?.completed).toBe(false);

    const altre = ev.modules.find((m) => m.moduleId === 'mans-epi');
    expect(altre?.actions).toBe(0);
    expect(altre?.accuracyPct).toBeNull();
    expect(altre?.meanDurationMs).toBeNull();
  });

  it('marca el mòdul com a completat només amb una acció module_complete sense error', () => {
    const logs = [
      log({ action: MODULE_COMPLETE_ACTION }),
      log({ moduleId: 'mans-epi', action: MODULE_COMPLETE_ACTION, isError: true }),
    ];
    const ev = computeEvidence(logs, MODULES);
    expect(ev.modules.find((m) => m.moduleId === 'residus')?.completed).toBe(true);
    expect(ev.modules.find((m) => m.moduleId === 'mans-epi')?.completed).toBe(false);
    expect(ev.completedModules).toBe(1);
  });

  it('afegeix mòduls presents als logs i no declarats', () => {
    const ev = computeEvidence([log({ moduleId: 'desconegut' })], MODULES);
    expect(ev.modules.map((m) => m.moduleId)).toContain('desconegut');
  });

  it('sense logs retorna zeros i nulls', () => {
    const ev = computeEvidence([], MODULES);
    expect(ev.totalActions).toBe(0);
    expect(ev.accuracyPct).toBeNull();
    expect(ev.meanDurationMs).toBeNull();
  });
});

describe('evaluateBadges (TCAI-SIM)', () => {
  const baseEvidence = computeEvidence([], MODULES);

  it('cap insígnia sense evidències', () => {
    const unlocked = evaluateBadges({ evidence: baseEvidence, logs: [] });
    expect(Object.values(unlocked).every((v) => v === false)).toBe(true);
  });

  it('Guardià dels Residus exigeix estació completada, ítems diferents i cap LV sense resoldre', () => {
    const logs: ActionLog[] = [
      ...stationItems('residus', 'res'),
      log({ moduleId: 'residus', action: MODULE_COMPLETE_ACTION, timestamp: '2026-12-01T10:05:00.000Z' }),
    ];
    expect(evaluateBadges({ evidence: computeEvidence(logs, MODULES), logs })['guardia-residus']).toBe(true);

    const dirty = [
      ...logs,
      log({
        moduleId: 'residus',
        action: 'red_line',
        caseId: 'res-no-resolt',
        details: 'res-no-resolt:III',
        isError: true,
        timestamp: '2026-12-01T10:06:00.000Z',
      }),
    ];
    expect(evaluateBadges({ evidence: computeEvidence(dirty, MODULES), logs: dirty })['guardia-residus']).toBe(false);

    const repeated = Array.from({ length: 10 }, (_, i) =>
      log({
        moduleId: 'residus',
        action: 'waste_classify',
        caseId: 'mateix-item',
        details: 'mateix-item:III',
        timestamp: `2026-12-01T10:${String(i).padStart(2, '0')}:00.000Z`,
      })
    ).concat([log({ moduleId: 'residus', action: MODULE_COMPLETE_ACTION })]);
    expect(evaluateBadges({ evidence: computeEvidence(repeated, MODULES), logs: repeated })['guardia-residus']).toBe(false);
  });

  it('Mans Netes, Cadena Estèril i Escriba Dental surten de l’estació completada amb ítems diferents', () => {
    const logs: ActionLog[] = [
      ...stationItems('mans-epi', 'ppe'),
      ...stationItems('esterilitzacio', 'est'),
      ...stationItems('odontograma', 'odo'),
      log({ moduleId: 'mans-epi', action: MODULE_COMPLETE_ACTION }),
      log({ moduleId: 'esterilitzacio', action: MODULE_COMPLETE_ACTION, timestamp: '2026-12-01T10:01:00.000Z' }),
      log({ moduleId: 'odontograma', action: MODULE_COMPLETE_ACTION, timestamp: '2026-12-01T10:02:00.000Z' }),
    ];
    const unlocked = evaluateBadges({ evidence: computeEvidence(logs, MODULES), logs });
    expect(unlocked['mans-netes']).toBe(true);
    expect(unlocked['cadena-esteril']).toBe(true);
    expect(unlocked['escriba-dental']).toBe(true);
  });

  it('Mestre de Constants exigeix estació completada i sense errors', () => {
    const clean: ActionLog[] = [
      ...stationItems('constants', 'vit'),
      log({ moduleId: 'constants', action: MODULE_COMPLETE_ACTION }),
    ];
    expect(evaluateBadges({ evidence: computeEvidence(clean, MODULES), logs: clean })['mestre-constants']).toBe(true);

    const withError: ActionLog[] = [
      ...clean,
      log({
        moduleId: 'constants',
        action: 'vitals_o2_target',
        caseId: 'vit-error',
        details: 'vit-error:100',
        isError: true,
        timestamp: '2026-12-01T10:09:00.000Z',
      }),
    ];
    expect(evaluateBadges({ evidence: computeEvidence(withError, MODULES), logs: withError })['mestre-constants']).toBe(false);
  });

  it('Detector de Línies Vermelles demana encertar tots els casos LV', () => {
    const lvIds = redLineCases().map((c) => c.id);
    const okLogs: ActionLog[] = lvIds.map((id, i) =>
      log({
        moduleId: 'trap-cases',
        action: 'trap_answer',
        details: `${id}:ok`,
        timestamp: `2026-12-01T10:1${i}:00.000Z`,
      })
    );
    expect(evaluateBadges({ evidence: computeEvidence(okLogs, MODULES), logs: okLogs })['detector-lv']).toBe(true);

    const incomplete = okLogs.slice(1);
    expect(evaluateBadges({ evidence: computeEvidence(incomplete, MODULES), logs: incomplete })['detector-lv']).toBe(false);
  });

  it('getBadgeStatuses retorna una entrada per insígnia amb unlocked', () => {
    const statuses = getBadgeStatuses({ evidence: baseEvidence, logs: [] });
    expect(statuses).toHaveLength(BADGES.length);
    expect(statuses.every((s) => typeof s.unlocked === 'boolean')).toBe(true);
  });
});
