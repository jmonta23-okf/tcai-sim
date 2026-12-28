/**
 * analytics.ts — separa els esdeveniments de sistema dels intents avaluables.
 *
 * · `graded_attempt`: un intent de l'alumnat que compta per a la precisió.
 * · `system_event`: fets del sistema (mòdul completat, reinici d'activitat,
 *   inici/fi de sessió…) que NO han d'inflar ni diluir el percentatge d'encert.
 *
 * Els registres antics sense `eventType` es normalitzen amb un fallback:
 * les accions conegudes de sistema es tracten com a `system_event` i la
 * resta com a `graded_attempt`.
 */

import type { ActionLog } from './exportSchema';

export type EventType = 'graded_attempt' | 'system_event';

/** Accions que, per defecte, són esdeveniments de sistema. */
export const SYSTEM_ACTIONS: readonly string[] = [
  'module_complete',
  'station_retry',
  'session_start',
  'session_end',
  'red_line',
];

/** Normalitza el tipus d'esdeveniment (amb fallback per a imports antics). */
export function normalizeEventType(log: Pick<ActionLog, 'action' | 'eventType'>): EventType {
  if (log.eventType) return log.eventType;
  return SYSTEM_ACTIONS.includes(log.action) ? 'system_event' : 'graded_attempt';
}

/** Cert si el registre és un intent avaluable. */
export function isGradableLog(log: Pick<ActionLog, 'action' | 'eventType'>): boolean {
  return normalizeEventType(log) === 'graded_attempt';
}

/** Filtra només els intents avaluables. */
export function gradableLogs(logs: readonly ActionLog[]): ActionLog[] {
  return logs.filter((log) => isGradableLog(log));
}

export interface AttemptStats {
  /** Nombre d'intents avaluables. */
  gradedAttempts: number;
  /** Nombre d'intents avaluables amb error. */
  gradedErrors: number;
  /** Percentatge d'encert sobre intents avaluables (null si no n'hi ha). */
  accuracyPct: number | null;
  /** Registres marcats com a reintent. */
  retries: number;
  /** Línies Vermelles registrades. */
  redLines: number;
  /** Nombre de casos diferents (caseId) amb algun intent avaluable. */
  distinctCases: number;
}

/** Calcula les mètriques d'un conjunt de registres (només intents avaluables). */
export function summarizeAttempts(logs: readonly ActionLog[]): AttemptStats {
  const graded = gradableLogs(logs);
  const errors = graded.filter((l) => l.isError === true).length;
  const cases = new Set(
    graded.map((l) => l.caseId).filter((c): c is string => typeof c === 'string' && c.length > 0)
  );
  return {
    gradedAttempts: graded.length,
    gradedErrors: errors,
    accuracyPct:
      graded.length === 0
        ? null
        : Math.round(((graded.length - errors) / graded.length) * 1000) / 10,
    retries: logs.filter((l) => l.isRetry === true).length,
    redLines: logs.filter((l) => l.action === 'red_line').length,
    distinctCases: cases.size,
  };
}
