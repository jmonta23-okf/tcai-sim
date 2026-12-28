/**
 * useStation.ts — estat compartit d'una estació: logs de Dexie de l'alumne
 * actiu, registre d'accions amb durada real i marca de completada.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, type LogRow } from '../lib/db';
import { MODULE_COMPLETE_ACTION } from '../lib/evidence';
import { useAuthStore } from '../store/useAuthStore';

export interface RecordOptions {
  isError?: boolean;
  details?: string;
  durationMs?: number;
}

export interface StationApi {
  studentId: string;
  logs: LogRow[];
  record: (action: string, options?: RecordOptions) => Promise<void>;
  complete: (details?: string) => Promise<void>;
  completed: boolean;
  redLines: number;
}

export function useStation(moduleId: string): StationApi {
  const studentId = useAuthStore((s) => s.studentId);
  const [allLogs, setAllLogs] = useState<LogRow[]>([]);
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
      const now = Date.now();
      const previous = lastAt.current ?? now;
      const durationMs = options.durationMs ?? Math.max(0, now - previous);
      lastAt.current = now;
      await db.actionLogs.add({
        studentId,
        moduleId,
        action,
        timestamp: new Date(now).toISOString(),
        durationMs,
        ...(options.isError !== undefined ? { isError: options.isError } : {}),
        ...(options.details !== undefined ? { details: options.details } : {}),
      });
      await reload();
    },
    [moduleId, reload, studentId]
  );

  const complete = useCallback(
    async (details = 'Estació completada') => {
      await record(MODULE_COMPLETE_ACTION, { details });
    },
    [record]
  );

  const completed = useMemo(
    () => logs.some((l) => !l.isError && l.action === MODULE_COMPLETE_ACTION),
    [logs]
  );

  const redLines = useMemo(
    () => logs.filter((l) => l.action === 'red_line').length,
    [logs]
  );

  return { studentId, logs, record, complete, completed, redLines };
}
