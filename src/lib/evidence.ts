/**
 * evidence.ts — motor pur d'avaluació basada en evidències reals.
 *
 * No compta clics ornamentals: cada mètrica surt dels `actionLogs` que
 * l'alumnat ha generat fent l'activitat (accions, errors, durada real).
 * Els mòduls sense cap acció queden amb 0 evidències i `completed: false`.
 */

import type { ActionLog } from './exportSchema';
import { meanDurationMs } from './exportSchema';

/** Acció convencions per marcar que un mòdul s'ha completat correctament. */
export const MODULE_COMPLETE_ACTION = 'module_complete';

export interface ModuleDescriptor {
  id: string;
  label: string;
}

export interface ModuleEvidence {
  moduleId: string;
  label: string;
  actions: number;
  errors: number;
  /** Percentatge d'accions sense error (null si no hi ha accions). */
  accuracyPct: number | null;
  /** Durada mitjana real (ms) dels logs que la informen (null si cap). */
  meanDurationMs: number | null;
  /** Cert si hi ha una acció `module_complete` sense error en aquest mòdul. */
  completed: boolean;
  /** Nombre d'alumnes diferents amb alguna acció en aquest mòdul. */
  students: number;
}

export interface EvidenceSummary {
  totalActions: number;
  totalErrors: number;
  accuracyPct: number | null;
  meanDurationMs: number | null;
  completedModules: number;
  modules: ModuleEvidence[];
}

function accuracy(actions: number, errors: number): number | null {
  if (actions === 0) return null;
  return Math.round(((actions - errors) / actions) * 1000) / 10;
}

function summarizeModule(
  moduleId: string,
  label: string,
  logs: readonly ActionLog[]
): ModuleEvidence {
  const errors = logs.filter((l) => l.isError).length;
  return {
    moduleId,
    label,
    actions: logs.length,
    errors,
    accuracyPct: accuracy(logs.length, errors),
    meanDurationMs: meanDurationMs(logs),
    completed: logs.some((l) => !l.isError && l.action === MODULE_COMPLETE_ACTION),
    students: new Set(logs.map((l) => l.studentId.trim().toUpperCase())).size,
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

  const allErrors = logs.filter((l) => l.isError).length;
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
    totalErrors: allErrors,
    accuracyPct: accuracy(logs.length, allErrors),
    meanDurationMs: meanDurationMs(logs),
    completedModules: perModule.filter((m) => m.completed).length,
    modules: perModule,
  };
}
