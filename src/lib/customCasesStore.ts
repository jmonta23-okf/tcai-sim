/**
 * customCasesStore.ts — emmagatzematge NOMÉS LOCAL dels casos personalitzats
 * importats pel docent (localStorage del navegador, sense cap servidor).
 */

import type { AiAuditCase } from './aiAuditCases';
import type { OkfProvenance } from './okfGovernance';
import type { TrapCase } from './trapCases';

export interface StoredCustomCases {
  trapCases: TrapCase[];
  aiAuditCases: AiAuditCase[];
}

const STORAGE_KEY = 'tcai-sim:custom-cases';
const CHANGE_EVENT = 'tcai-custom-cases-changed';

const EMPTY: StoredCustomCases = { trapCases: [], aiAuditCases: [] };

function storageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

/** Llegeix el paquet local de casos personalitzats (mai llança). */
export function readCustomCases(): StoredCustomCases {
  if (!storageAvailable()) return { ...EMPTY };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return { ...EMPTY };
    const obj = parsed as Partial<StoredCustomCases>;
    return {
      trapCases: Array.isArray(obj.trapCases) ? obj.trapCases : [],
      aiAuditCases: Array.isArray(obj.aiAuditCases) ? obj.aiAuditCases : [],
    };
  } catch {
    return { ...EMPTY };
  }
}

function notify(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Desa el paquet sencer i avisa les estacions obertes. */
export function writeCustomCases(bundle: StoredCustomCases): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
  } catch {
    /* quota exhaurida o mode privat: no trenquem l'activitat */
  }
  notify();
}

/** Afegeix casos (substitueix els que tinguin el mateix id). */
export function addCustomCases(added: StoredCustomCases): StoredCustomCases {
  const current = readCustomCases();
  const mergeTrap = new Map(current.trapCases.map((c) => [c.id, c]));
  for (const c of added.trapCases) mergeTrap.set(c.id, c);
  const mergeAi = new Map(current.aiAuditCases.map((c) => [c.id, c]));
  for (const c of added.aiAuditCases) mergeAi.set(c.id, c);
  const next: StoredCustomCases = {
    trapCases: [...mergeTrap.values()],
    aiAuditCases: [...mergeAi.values()],
  };
  writeCustomCases(next);
  return next;
}

/** Esborra tots els casos personalitzats locals. */
export function clearCustomCases(): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* res a fer */
  }
  notify();
}

/** Subscripció als canvis (perquè les estacions es refresquin en directe). */
export function subscribeCustomCases(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

/** Cert si una procedència correspon a un cas personalitzat local. */
export function isCustomProvenance(provenance: OkfProvenance): boolean {
  return provenance.verified?.by === 'process:teacher-import-pending';
}
