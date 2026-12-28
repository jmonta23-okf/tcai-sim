/**
 * evidence.ts — motor pur d'avaluació basada en evidències reals.
 *
 * Els KPIs de precisió (%) i d'errors només es calculen sobre **intents
 * avaluables** (`graded_attempt`): els esdeveniments de sistema (mòdul
 * completat, reinici…) no inflen ni dilueixen el percentatge.
 */

import type { ActionLog } from './exportSchema';
import { meanDurationMs } from './exportSchema';
import { gradableLogs, summarizeAttempts } from './analytics';

/** Acció convenció per marcar que un mòdul s'ha completat correctament. */
export const MODULE_COMPLETE_ACTION = 'module_complete';

export interface ModuleDescriptor {
  id: string;
  label: string;
}

export interface ModuleEvidence {
  moduleId: string;
  label: string;
  /** Tots els registres del mòdul (inclou esdeveniments de sistema). */
  actions: number;
  /** Intents avaluables. */
  gradedAttempts: number;
  /** Errors només sobre intents avaluables. */
  errors: number;
  /** Percentatge d'encert sobre intents avaluables (null si no n'hi ha). */
  accuracyPct: number | null;
  /** Durada mitjana real (ms) dels intents avaluables que la informen. */
  meanDurationMs: number | null;
  /** Cert si hi ha una acció `module_complete` sense error en aquest mòdul. */
  completed: boolean;
  /** Nombre d'alumnes diferents amb alguna acció en aquest mòdul. */
  students: number;
  /** Reintents registrats al mòdul. */
  retries: number;
  /** Línies Vermelles registrades al mòdul. */
  redLines: number;
}

export interface EvidenceSummary {
  totalActions: number;
  gradedAttempts: number;
  totalErrors: number;
  accuracyPct: number | null;
  meanDurationMs: number | null;
  completedModules: number;
  retries: number;
  redLines: number;
  distinctCases: number;
  modules: ModuleEvidence[];
}

function summarizeModule(
  moduleId: string,
  label: string,
  logs: readonly ActionLog[]
): ModuleEvidence {
  const stats = summarizeAttempts(logs);
  return {
    moduleId,
    label,
    actions: logs.length,
    gradedAttempts: stats.gradedAttempts,
    errors: stats.gradedErrors,
    accuracyPct: stats.accuracyPct,
    meanDurationMs: meanDurationMs(gradableLogs(logs)),
    completed: logs.some((l) => !l.isError && l.action === MODULE_COMPLETE_ACTION),
    students: new Set(logs.map((l) => l.studentId.trim().toUpperCase())).size,
    retries: stats.retries,
    redLines: stats.redLines,
  };
}

/**
 * Calcula l'evidència per mòdul. Els mòduls declarats a `modules` hi surten
 * sempre (encara que no tinguin accions); qualsevol `moduleId` present als logs
 * i no declarat s'afegeix al final per no perdre evidències.
 */
export function computeEvidence(
  logs: readonly ActionLog[],
  modules: readonly ModuleDescriptor[]
): EvidenceSummary {
  const known = new Map<string, string>();
  for (const m of modules) known.set(m.id, m.label);
  for (const log of logs) {
    if (!known.has(log.moduleId)) known.set(log.moduleId, log.moduleId);
  }

  const stats = summarizeAttempts(logs);
  const perModule: ModuleEvidence[] = [];
  for (const [moduleId, label] of known) {
    perModule.push(
      summarizeModule(
        moduleId,
        label,
        logs.filter((l) => l.moduleId === moduleId)
      )
    );
  }

  return {
    totalActions: logs.length,
    gradedAttempts: stats.gradedAttempts,
    totalErrors: stats.gradedErrors,
    accuracyPct: stats.accuracyPct,
    meanDurationMs: meanDurationMs(gradableLogs(logs)),
    completedModules: perModule.filter((m) => m.completed).length,
    retries: stats.retries,
    redLines: stats.redLines,
    distinctCases: stats.distinctCases,
    modules: perModule,
  };
}
