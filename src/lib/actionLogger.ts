/**
 * actionLogger.ts — registre d'accions amb `eventType` explícit i durada real.
 *
 * Sempre mesura una durada > 0 ms (encara que l'acció es faci dins el mateix
 * mil·lisegon en què es va obrir el cas): `elapsedMs` retorna com a mínim 1.
 */

import { db, type LogRow } from './db';
import { nowMs } from './clock';
import { SYSTEM_ACTIONS, type EventType } from './analytics';
import { simulatorConfig } from '../config/simulatorConfig';

export interface LogActionInput {
  studentId: string;
  moduleId: string;
  action: string;
  caseId?: string;
  details?: string;
  isError?: boolean;
  isRetry?: boolean;
  eventType?: EventType;
  /** Instant d'inici (ms) des del qual es mesura la durada. */
  startedAt?: number;
}

/** Durada en ms amb un mínim d'1 ms (mai 0 ms per a un intent real). */
export function elapsedMs(startedAt: number, now: number = nowMs()): number {
  return Math.max(1, now - startedAt);
}

/** Desa un registre a `actionLogs` amb el seu tipus d'esdeveniment. */
export async function logAction(input: LogActionInput): Promise<LogRow> {
  const now = nowMs();
  const eventType: EventType =
    input.eventType ?? (SYSTEM_ACTIONS.includes(input.action) ? 'system_event' : 'graded_attempt');
  const curriculumTags =
    simulatorConfig.modules.find((m) => m.id === input.moduleId)?.otTags ?? [];
  const entry: LogRow = {
    studentId: input.studentId,
    moduleId: input.moduleId,
    action: input.action,
    timestamp: new Date(now).toISOString(),
    eventType,
    ...(input.caseId ? { caseId: input.caseId } : {}),
    ...(input.startedAt !== undefined ? { durationMs: elapsedMs(input.startedAt, now) } : {}),
    ...(input.isError !== undefined ? { isError: input.isError } : {}),
    ...(input.isRetry !== undefined ? { isRetry: input.isRetry } : {}),
    ...(input.details !== undefined ? { details: input.details } : {}),
    ...(curriculumTags.length > 0 ? { curriculumTags } : {}),
  };
  await db.actionLogs.add(entry);
  return entry;
}
