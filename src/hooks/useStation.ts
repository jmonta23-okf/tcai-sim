/**
 * useStation.ts — estat compartit d'una estació: logs de Dexie de l'alumne
 * actiu, registre d'accions amb `eventType` i durada real (>= 1 ms), i
 * persistència d'intents i Línies Vermelles per alumne (attemptStore).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, type LogRow } from '../lib/db';
import { MODULE_COMPLETE_ACTION } from '../lib/evidence';
import { SYSTEM_ACTIONS } from '../lib/analytics';
import { elapsedMs } from '../lib/actionLogger';
import {
  attemptStore,
  hasActiveRedLine,
  type CaseAttemptState,
} from '../lib/attemptStore';
import { nowMs } from '../lib/clock';
import { useAuthStore } from '../store/useAuthStore';
import { simulatorConfig } from '../config/simulatorConfig';

export interface RecordOptions {
  isError?: boolean;
  details?: string;
  durationMs?: number;
  caseId?: string;
}

export interface StationApi {
  studentId: string;
  logs: LogRow[];
  record: (action: string, options?: RecordOptions) => Promise<void>;
  complete: (details?: string) => Promise<void>;
  completed: boolean;
  redLines: number;
  /** Cert si hi ha una Línia Vermella registrada i sense resoldre. */
  persistedRedLine: boolean;
  /** Estat persistent d'intents de l'estació (clau = moduleId). */
  attemptState: CaseAttemptState | undefined;
}

function itemKeyOf(options: RecordOptions, moduleId: string): string {
  if (options.caseId && options.caseId.trim() !== '') return options.caseId.trim();
  const detail = (options.details ?? '').trim();
  if (detail !== '') return detail.split(':')[0];
  return moduleId;
}

export function useStation(moduleId: string): StationApi {
  const studentId = useAuthStore((s) => s.studentId);
  const [allLogs, setAllLogs] = useState<LogRow[]>([]);
  const [attemptTick, setAttemptTick] = useState(0);
  const lastAt = useRef<number | null>(null);

  const reload = useCallback(async () => {
    if (!studentId) return;
    try {
      const rows = await db.actionLogs.where('studentId').equals(studentId).toArray();
      setAllLogs(rows);
    } catch {
      setAllLogs([]);
    }
  }, [studentId]);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    db.actionLogs
      .where('studentId')
      .equals(studentId)
      .toArray()
      .then((rows) => {
        if (!cancelled) setAllLogs(rows);
      })
      .catch(() => {
        if (!cancelled) setAllLogs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const logs = useMemo(
    () => allLogs.filter((l) => l.moduleId === moduleId),
    [allLogs, moduleId]
  );

  const record = useCallback(
    async (action: string, options: RecordOptions = {}) => {
      if (!studentId) return;
      const now = nowMs();
      const previous = lastAt.current ?? now;
      const durationMs =
        options.durationMs !== undefined ? Math.max(1, options.durationMs) : elapsedMs(previous, now);
      lastAt.current = now;
      const isSystem = SYSTEM_ACTIONS.includes(action);
      const key =
        action === 'red_line'
          ? (options.caseId ?? moduleId)
          : itemKeyOf(options, moduleId);
      const prevState = attemptStore.get(studentId, key);
      const isRetry = !isSystem && prevState !== undefined && prevState.attempts > 0;
      const curriculumTags = simulatorConfig.modules.find((m) => m.id === moduleId)?.otTags ?? [];

      await db.actionLogs.add({
        studentId,
        moduleId,
        action,
        timestamp: new Date(now).toISOString(),
        durationMs,
        eventType: isSystem ? 'system_event' : 'graded_attempt',
        ...(options.caseId ? { caseId: options.caseId } : {}),
        ...(options.isError !== undefined ? { isError: options.isError } : {}),
        ...(isRetry ? { isRetry: true } : {}),
        ...(options.details !== undefined ? { details: options.details } : {}),
        ...(curriculumTags.length > 0 ? { curriculumTags } : {}),
      });

      if (action === 'red_line') {
        attemptStore.recordAttempt(studentId, key, { passed: false, redLine: true });
        setAttemptTick((t) => t + 1);
      } else if (!isSystem) {
        attemptStore.recordAttempt(studentId, key, {
          passed: options.isError !== true,
          redLine: false,
        });
      }
      await reload();
    },
    [moduleId, reload, studentId]
  );

  const complete = useCallback(
    async (details = 'Estació completada') => {
      await record(MODULE_COMPLETE_ACTION, { details });
      if (studentId) {
        const stationState = attemptStore.get(studentId, moduleId);
        if (stationState) {
          attemptStore.recordAttempt(studentId, moduleId, { passed: true, redLine: false });
          setAttemptTick((t) => t + 1);
        }
      }
    },
    [moduleId, record, studentId]
  );

  const completed = useMemo(
    () => logs.some((l) => !l.isError && l.action === MODULE_COMPLETE_ACTION),
    [logs]
  );

  const redLines = useMemo(
    () => logs.filter((l) => l.action === 'red_line').length,
    [logs]
  );

  const attemptState = useMemo(() => {
    if (!studentId) return undefined;
    // `attemptTick` invalida la memoïtzació després de cada intent registrat.
    return attemptTick >= 0 ? attemptStore.get(studentId, moduleId) : undefined;
  }, [studentId, moduleId, attemptTick]);

  return {
    studentId,
    logs,
    record,
    complete,
    completed,
    redLines,
    persistedRedLine: hasActiveRedLine(attemptState),
    attemptState,
  };
}
