/**
 * teacherSessions.ts — persistència de les sessions importades pel docent a
 * `sessionStorage`: sobreviuen a un F5 però es tanquen en tancar la pestanya.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import { parseExportPayload, type ExportPayloadV1 } from './exportSchema';

export const TEACHER_SESSIONS_KEY = `${STORAGE_PREFIX}:teacher-sessions:${simulatorConfig.id}`;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/** Llegeix i valida els payloads desats a la sessió (mai llança). */
export function readImportedPayloads(): ExportPayloadV1[] {
  const ss = storage();
  if (!ss) return [];
  try {
    const raw = ss.getItem(TEACHER_SESSIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ExportPayloadV1[] = [];
    for (const item of parsed) {
      const res = parseExportPayload(item);
      if (res.ok) out.push(res.payload);
    }
    return out;
  } catch {
    return [];
  }
}

/** Desa els payloads importats a la sessió del navegador. */
export function writeImportedPayloads(payloads: readonly ExportPayloadV1[]): void {
  const ss = storage();
  if (!ss) return;
  try {
    ss.setItem(TEACHER_SESSIONS_KEY, JSON.stringify(payloads));
  } catch {
    /* quota exhaurida o mode privat: es queda només en memòria */
  }
}

/** Esborra les sessions importades de `sessionStorage`. */
export function clearImportedPayloads(): void {
  const ss = storage();
  if (!ss) return;
  try {
    ss.removeItem(TEACHER_SESSIONS_KEY);
  } catch {
    /* res a fer */
  }
}
