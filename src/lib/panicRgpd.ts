/**
 * panicRgpd.ts — «Pànic RGPD»: esborrat complet de les dades locals de l'app.
 *
 * Esborra, en aquest ordre:
 *   1. La base de dades IndexedDB de l'aplicació (via Dexie) i qualsevol altra
 *      base oberta pel navegador (si `indexedDB.databases` està disponible).
 *   2. `localStorage` (codi/àlies d'alumne, reflexions, configuració…).
 *   3. `sessionStorage` (inclosa la sessió docent).
 *   4. Només les cachés de DADES D'USUARI (si n'hi ha). MAI les cachés de
 *      l'app-shell del Service Worker (`<prefix>-*`), perquè l'aplicació
 *      continuï funcionant 100 % offline després del Pànic RGPD.
 *
 * Les operacions són idempotents i tolerants a errors: si una part falla, les
 * altres s'executen igualment. El resultat informa de què s'ha buidat.
 * L'entorn es pot injectar (`PanicEnv`) per testar-ho amb mocks.
 */

import { STORAGE_PREFIX } from '../config/simulatorConfig';
import { attemptStorageKey } from './attemptStore';
import { auditProgressKey } from './auditProgress';
import { db } from './db';
import { reflectionKey } from './reflection';

/** Prefix de les cachés de l'app-shell del Service Worker (no s'esborren mai). */
export const APP_SHELL_CACHE_PREFIX = `${STORAGE_PREFIX}-`;
/** Prefix reservat a possibles cachés de dades d'usuari (aquestes sí s'esborren). */
export const USER_DATA_CACHE_PREFIX = `${STORAGE_PREFIX}-user-data`;

export interface PanicEnv {
  deleteDatabase: () => Promise<void>;
  clearLocalStorage: () => void;
  clearSessionStorage: () => void;
  clearCaches: () => Promise<number>;
}

export interface PanicReport {
  indexedDb: boolean;
  localStorage: boolean;
  sessionStorage: boolean;
  cachesDeleted: number;
  errors: string[];
}

function deleteIdbDatabase(factory: IDBFactory, name: string): Promise<void> {
  return new Promise<void>((resolve) => {
    try {
      const req = factory.deleteDatabase(name);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

/** Tanca i esborra la BD de Dexie i, si pot, la resta de bases del navegador. */
export async function deleteIndexedDbSafe(errors: string[] = []): Promise<boolean> {
  let ok = false;
  try {
    await db.delete();
    ok = true;
  } catch (e) {
    errors.push(`IndexedDB (Dexie): ${(e as Error).message}`);
  }

  const factory = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  if (factory && typeof factory.databases === 'function') {
    try {
      const dbs = await factory.databases();
      for (const info of dbs) {
        if (info.name) await deleteIdbDatabase(factory, info.name);
      }
      ok = true;
    } catch (e) {
      errors.push(`IndexedDB (enumeració): ${(e as Error).message}`);
    }
  }
  return ok;
}

/**
 * Esborra NOMÉS les cachés de dades d'usuari (`<prefix>-user-data*`).
 * Mai no esborra les cachés de l'app-shell del Service Worker (`<prefix>-<hash>`),
 * de manera que l'aplicació continua funcionant offline després del pànic.
 * Retorna quantes cachés ha esborrat.
 */
export async function clearCachesSafe(
  errors: string[] = [],
  cacheStorage: Pick<CacheStorage, 'keys' | 'delete'> | undefined = (
    globalThis as { caches?: CacheStorage }
  ).caches
): Promise<number> {
  if (!cacheStorage) return 0;
  try {
    const keys = await cacheStorage.keys();
    const userDataKeys = keys.filter((key) => key.startsWith(USER_DATA_CACHE_PREFIX));
    for (const key of userDataKeys) {
      await cacheStorage.delete(key);
    }
    return userDataKeys.length;
  } catch (e) {
    errors.push(`Caches: ${(e as Error).message}`);
    return 0;
  }
}

/**
 * Entorn real del navegador (el que fa servir el botó de pànic).
 * Propaga l'array `errors` de `deleteIndexedDbSafe` / `clearCachesSafe` i
 * llança si alguna part falla, perquè `executePanicRgpd()` no retorni mai
 * falsament `indexedDb: true, errors: []`.
 */
export const defaultPanicEnv: PanicEnv = {
  deleteDatabase: async () => {
    const errors: string[] = [];
    const ok = await deleteIndexedDbSafe(errors);
    if (!ok || errors.length > 0) {
      throw new Error(errors.join(' · ') || 'No s’ha pogut esborrar IndexedDB.');
    }
  },
  clearLocalStorage: () => {
    globalThis.localStorage?.clear();
  },
  clearSessionStorage: () => {
    globalThis.sessionStorage?.clear();
  },
  clearCaches: async () => {
    const errors: string[] = [];
    const deleted = await clearCachesSafe(errors);
    if (errors.length > 0) {
      throw new Error(errors.join(' · '));
    }
    return deleted;
  },
};

/**
 * Executa l'esborrat complet. Sense arguments usa el navegador; amb `env`
 * es pot injectar un entorn fals (tests).
 */
export async function executePanicRgpd(env: PanicEnv = defaultPanicEnv): Promise<PanicReport> {
  const errors: string[] = [];
  const report: PanicReport = {
    indexedDb: false,
    localStorage: false,
    sessionStorage: false,
    cachesDeleted: 0,
    errors,
  };

  try {
    await env.deleteDatabase();
    report.indexedDb = true;
  } catch (e) {
    errors.push(`IndexedDB: ${(e as Error).message}`);
  }

  try {
    env.clearLocalStorage();
    report.localStorage = true;
  } catch (e) {
    errors.push(`localStorage: ${(e as Error).message}`);
  }

  try {
    env.clearSessionStorage();
    report.sessionStorage = true;
  } catch (e) {
    errors.push(`sessionStorage: ${(e as Error).message}`);
  }

  try {
    report.cachesDeleted = await env.clearCaches();
  } catch (e) {
    errors.push(`caches: ${(e as Error).message}`);
  }

  return report;
}


// ─── Pànic de l'alumne actiu (equips compartits) ──────────────────────────────

export interface StudentPanicEnv {
  deleteStudentData: () => Promise<void>;
  clearStudentLocal: () => void;
}

export interface StudentPanicReport {
  indexedDb: boolean;
  localStorage: boolean;
  errors: string[];
}

/**
 * Entorn real del Pànic de l'alumne: esborra NOMÉS les dades de l'alumne
 * actiu (les seves accions a `actionLogs`, la seva reflexió, els seus intents
 * i el seu perfil). NO toca els casos personalitzats del docent, ni el mapa
 * àlies↔NIA, ni les dades d'altres alumnes, ni la caché offline de l'app.
 */
export function defaultStudentPanicEnv(studentId: string): StudentPanicEnv {
  const id = studentId.trim().toUpperCase();
  return {
    deleteStudentData: async () => {
      if (!id) return;
      // Cerca insensible a majúscules: si algun registre antic és en minúscules,
      // també s'esborra.
      const rows = await db.actionLogs.toArray();
      const ids = rows
        .filter((row) => row.studentId.trim().toUpperCase() === id)
        .map((row) => row.id)
        .filter((rowId): rowId is number => typeof rowId === 'number');
      if (ids.length > 0) await db.actionLogs.bulkDelete(ids);
    },
    clearStudentLocal: () => {
      const ls = globalThis.localStorage;
      if (!ls) return;
      if (id) {
        ls.removeItem(reflectionKey(id));
        ls.removeItem(attemptStorageKey(id));
        ls.removeItem(auditProgressKey(id));
      }
      // Perfil d'alumne actiu (els casos del docent i el mapa NIA viuen en altres claus).
      ls.removeItem(`${STORAGE_PREFIX}-auth`);
      // El paquet d'aula es CONSERVA en un pànic individual: en un ordinador
      // compartit el següent alumne el necessita (es treu amb «Neteja el paquet carregat»).
    },
  };
}

/** Executa el Pànic de l'alumne actiu (idempotent i tolerant a errors). */
export async function executeStudentPanic(
  studentId: string,
  env: StudentPanicEnv = defaultStudentPanicEnv(studentId)
): Promise<StudentPanicReport> {
  const errors: string[] = [];
  const report: StudentPanicReport = { indexedDb: false, localStorage: false, errors };
  try {
    await env.deleteStudentData();
    report.indexedDb = true;
  } catch (e) {
    errors.push(`IndexedDB (alumne): ${(e as Error).message}`);
  }
  try {
    env.clearStudentLocal();
    report.localStorage = true;
  } catch (e) {
    errors.push(`localStorage (alumne): ${(e as Error).message}`);
  }
  return report;
}
