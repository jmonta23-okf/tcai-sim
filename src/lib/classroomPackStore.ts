/**
 * classroomPackStore.ts — magatzem local del PAQUET D'AULA carregat per
 * l'alumnat (Trap Cases i «Audita la IA»). Independent dels esborranys del
 * docent: l'alumne no necessita PIN per carregar el paquet compartit.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditCases';
import type { TrapCase } from './trapCases';

export interface StoredClassroomPack {
  packId: string;
  title: string;
  cycleLabel: string;
  createdAt: string;
  trapCases: TrapCase[];
  aiAuditCases: AiAuditCase[];
}

const STORAGE_KEY = `${STORAGE_PREFIX}:classroom-pack:${simulatorConfig.id}`;
const CHANGE_EVENT = `${simulatorConfig.id}:classroom-pack-changed`;

function storageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readClassroomPack(): StoredClassroomPack | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Partial<StoredClassroomPack>;
    if (typeof obj.title !== 'string') return null;
    if (!Array.isArray(obj.trapCases) && !Array.isArray(obj.aiAuditCases)) return null;
    return {
      packId: typeof obj.packId === 'string' ? obj.packId : 'pack',
      title: obj.title,
      cycleLabel: typeof obj.cycleLabel === 'string' ? obj.cycleLabel : '',
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : '',
      trapCases: Array.isArray(obj.trapCases) ? obj.trapCases : [],
      aiAuditCases: Array.isArray(obj.aiAuditCases) ? obj.aiAuditCases : [],
    };
  } catch {
    return null;
  }
}

function notify(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function writeClassroomPack(pack: StoredClassroomPack): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pack));
  } catch {
    /* quota exhaurida o mode privat: no trenquem l'activitat */
  }
  notify();
}

export function clearClassroomPack(): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* res a fer */
  }
  notify();
}

export function subscribeClassroomPack(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener();
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(CHANGE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}
