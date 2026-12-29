/**
 * customCasesStore.ts — emmagatzematge NOMÉS LOCAL dels casos personalitzats
 * del docent (Trap Cases i «Audita la IA»). La clau inclou `simulatorConfig.id`.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import type { AiAuditCase } from './aiAuditCases';
import { nowMs } from './clock';
import { IMPORT_PENDING_BY, type OkfProvenance } from './okfGovernance';
import type { TrapCase } from './trapCases';
import {
  StoredAiAuditCaseSchema,
  StoredTrapCaseSchema,
  toAiAuditCase,
  toTrapCase,
} from './customCasesSchema';

export interface StoredCustomCases {
  trapCases: TrapCase[];
  aiAuditCases: AiAuditCase[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEY = `${simulatorConfig.id}:custom-cases`;
const CHANGE_EVENT = `${simulatorConfig.id}:custom-cases-changed`;

const EMPTY: StoredCustomCases = { trapCases: [], aiAuditCases: [] };

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function defaultStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* mode privat o sense accés: es fa servir memòria */
  }
  return memoryStorage();
}

/** Normalitza l'identificador del revisor (per defecte `docent`). */
export function sanitizeReviewerId(reviewerId: string): string {
  const clean = reviewerId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean.length > 0 ? clean : 'docent';
}

/** Cert si una procedència correspon a un cas personalitzat local (importat o revisat). */
export function isCustomProvenance(provenance: OkfProvenance): boolean {
  return (
    provenance.generated.by === IMPORT_PENDING_BY ||
    provenance.verified?.by === IMPORT_PENDING_BY
  );
}

export interface CustomCasesStore {
  read(): StoredCustomCases;
  write(bundle: StoredCustomCases): void;
  add(added: StoredCustomCases): StoredCustomCases;
  review(caseId: string, reviewerId?: string): StoredCustomCases;
  unreview(caseId: string): StoredCustomCases;
  remove(caseId: string): StoredCustomCases;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/** Crea un magatzem de casos personalitzats sobre un StorageLike. */
export function createCustomCasesStore(
  storage: StorageLike,
  nowIso: () => string = () => new Date(nowMs()).toISOString(),
  notify: () => void = () => undefined
): CustomCasesStore {
  const read = (): StoredCustomCases => {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return { ...EMPTY };
      const parsed: unknown = JSON.parse(raw);
      if (parsed === null || typeof parsed !== 'object') return { ...EMPTY };
      const obj = parsed as Partial<StoredCustomCases>;
      const trapCases: TrapCase[] = [];
      if (Array.isArray(obj.trapCases)) {
        for (const item of obj.trapCases) {
          const res = StoredTrapCaseSchema.safeParse(item);
          if (res.success) trapCases.push(toTrapCase(res.data));
        }
      }
      const aiAuditCases: AiAuditCase[] = [];
      if (Array.isArray(obj.aiAuditCases)) {
        for (const item of obj.aiAuditCases) {
          const res = StoredAiAuditCaseSchema.safeParse(item);
          if (res.success) aiAuditCases.push(toAiAuditCase(res.data));
        }
      }
      return { trapCases, aiAuditCases };
    } catch {
      return { ...EMPTY };
    }
  };

  const write = (bundle: StoredCustomCases): void => {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      /* quota exhaurida o mode privat: no trenquem l'activitat */
    }
    notify();
  };

  return {
    read,
    write,
    add: (added) => {
      const current = read();
      const traps = new Map(current.trapCases.map((c) => [c.id, c]));
      for (const c of added.trapCases) traps.set(c.id, c);
      const audits = new Map(current.aiAuditCases.map((c) => [c.id, c]));
      for (const c of added.aiAuditCases) audits.set(c.id, c);
      const next: StoredCustomCases = {
        trapCases: [...traps.values()],
        aiAuditCases: [...audits.values()],
      };
      write(next);
      return next;
    },
    review: (caseId, reviewerId = 'docent') => {
      const by = `human:${sanitizeReviewerId(reviewerId)}`;
      const at = nowIso();
      const current = read();
      const mark = <T extends { id: string; provenance: OkfProvenance }>(c: T): T =>
        c.id === caseId
          ? {
              ...c,
              provenance: {
                ...c.provenance,
                verified: { by, at, scope: 'revisió docent (panell docent)' },
              },
            }
          : c;
      const next: StoredCustomCases = {
        trapCases: current.trapCases.map(mark),
        aiAuditCases: current.aiAuditCases.map(mark),
      };
      write(next);
      return next;
    },
    unreview: (caseId) => {
      const current = read();
      const strip = <T extends { id: string; provenance: OkfProvenance }>(c: T): T => {
        if (c.id !== caseId) return c;
        const rest = { ...c.provenance };
        delete rest.verified;
        return { ...c, provenance: rest };
      };
      const next: StoredCustomCases = {
        trapCases: current.trapCases.map(strip),
        aiAuditCases: current.aiAuditCases.map(strip),
      };
      write(next);
      return next;
    },
    remove: (caseId) => {
      const current = read();
      const next: StoredCustomCases = {
        trapCases: current.trapCases.filter((c) => c.id !== caseId),
        aiAuditCases: current.aiAuditCases.filter((c) => c.id !== caseId),
      };
      write(next);
      return next;
    },
    clear: () => {
      try {
        storage.removeItem(STORAGE_KEY);
      } catch {
        /* res a fer */
      }
      notify();
    },
    subscribe: (listener) => {
      if (typeof window === 'undefined') return () => undefined;
      const handler = () => listener();
      window.addEventListener(CHANGE_EVENT, handler);
      window.addEventListener('storage', handler);
      return () => {
        window.removeEventListener(CHANGE_EVENT, handler);
        window.removeEventListener('storage', handler);
      };
    },
  };
}

function dispatchChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const defaultStore = createCustomCasesStore(defaultStorage(), undefined, dispatchChange);

export function readCustomCases(): StoredCustomCases {
  return defaultStore.read();
}

export function writeCustomCases(bundle: StoredCustomCases): void {
  defaultStore.write(bundle);
}

export function addCustomCases(added: StoredCustomCases): StoredCustomCases {
  return defaultStore.add(added);
}

/** Marca un cas com a validat docent → TrustBadge «✓ Validat docent». */
export function reviewCustomCase(caseId: string, reviewerId = 'docent'): StoredCustomCases {
  return defaultStore.review(caseId, reviewerId);
}

/** Retira la revisió humana d'un cas → torna a «Pendent de revisió docent». */
export function unreviewCustomCase(caseId: string): StoredCustomCases {
  return defaultStore.unreview(caseId);
}

/** Esborra un cas personalitzat local pel seu id. */
export function removeCustomCase(caseId: string): StoredCustomCases {
  return defaultStore.remove(caseId);
}

export function clearCustomCases(): void {
  defaultStore.clear();
}

export function subscribeCustomCases(listener: () => void): () => void {
  return defaultStore.subscribe(listener);
}
