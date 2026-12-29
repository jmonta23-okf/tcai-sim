/**
 * classroomPackStore.ts — magatzem local del PAQUET D'AULA carregat per
 * l'alumnat (Trap Cases i «Audita la IA»). Independent dels esborranys del
 * docent: l'alumne no necessita PIN per carregar el paquet compartit.
 */

import { z } from 'zod';
import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditCases';
import type { TrapCase } from './trapCases';
import {
  StoredAiAuditCaseSchema,
  StoredTrapCaseSchema,
  toAiAuditCase,
  toTrapCase,
} from './customCasesSchema';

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

const StoredClassroomPackSchema = z.object({
  packId: z.string().min(1).max(80),
  title: z.string().min(3).max(140),
  cycleLabel: z.string().max(120),
  createdAt: z.string().max(40),
  trapCases: z.array(z.unknown()).max(100),
  aiAuditCases: z.array(z.unknown()).max(100),
});

function degradeNonDeclared<T extends { provenance: { verified?: { by: string } } }>(item: T): T {
  if (item.provenance.verified && !item.provenance.verified.by.startsWith('declared:')) {
    const rest = { ...item.provenance };
    delete rest.verified;
    item.provenance = rest;
  }
  return item;
}

/**
 * Revalida el paquet llegit de `localStorage` amb zod cas a cas. Garanteix que
 * cap `verified.by` no surti amb prefix `human:` (només `declared:` es conserva;
 * qualsevol altra verificació es degrada a `unverified`).
 */
export function parseStoredClassroomPack(raw: unknown): StoredClassroomPack | null {
  const header = StoredClassroomPackSchema.safeParse(raw);
  if (!header.success) return null;
  const trapCases: TrapCase[] = [];
  for (const item of header.data.trapCases) {
    const parsed = StoredTrapCaseSchema.safeParse(item);
    if (parsed.success) trapCases.push(degradeNonDeclared(toTrapCase(parsed.data)));
  }
  const aiAuditCases: AiAuditCase[] = [];
  for (const item of header.data.aiAuditCases) {
    const parsed = StoredAiAuditCaseSchema.safeParse(item);
    if (parsed.success) aiAuditCases.push(degradeNonDeclared(toAiAuditCase(parsed.data)));
  }
  if (trapCases.length + aiAuditCases.length === 0) return null;
  return {
    packId: header.data.packId,
    title: header.data.title,
    cycleLabel: header.data.cycleLabel,
    createdAt: header.data.createdAt,
    trapCases,
    aiAuditCases,
  };
}

export function readClassroomPack(): StoredClassroomPack | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return parseStoredClassroomPack(JSON.parse(raw));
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
