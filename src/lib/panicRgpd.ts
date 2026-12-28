/**
 * panicRgpd.ts — «Pànic RGPD»: esborrat complet de les dades locals de l'app.
 *
 * Esborra, en aquest ordre:
 *   1. La base de dades IndexedDB de l'aplicació (via Dexie) i qualsevol altra
 *      base oberta pel navegador (si `indexedDB.databases` està disponible).
 *   2. `localStorage` (codi/àlies d'alumne, reflexions, configuració…).
 *   3. `sessionStorage` (inclosa la sessió docent).
 *   4. Les cachés del Service Worker (`caches`), si existeixen.
 *
 * Les operacions són idempotents i tolerants a errors: si una part falla, les
 * altres s'executen igualment. El resultat informa de què s'ha buidat.
 * L'entorn es pot injectar (`PanicEnv`) per testar-ho amb mocks.
 */

import { db } from './db';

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

/** Esborra totes les cachés del Service Worker. Retorna quantes n'ha esborrat. */
export async function clearCachesSafe(errors: string[] = []): Promise<number> {
  const cacheStorage = (globalThis as { caches?: CacheStorage }).caches;
  if (!cacheStorage) return 0;
  try {
    const keys = await cacheStorage.keys();
    for (const key of keys) {
      await cacheStorage.delete(key);
    }
    return keys.length;
  } catch (e) {
    errors.push(`Caches: ${(e as Error).message}`);
    return 0;
  }
}

/** Entorn real del navegador (el que fa servir el botó de pànic). */
export const defaultPanicEnv: PanicEnv = {
  deleteDatabase: () => deleteIndexedDbSafe().then(() => undefined),
  clearLocalStorage: () => {
    globalThis.localStorage?.clear();
  },
  clearSessionStorage: () => {
    globalThis.sessionStorage?.clear();
  },
  clearCaches: () => clearCachesSafe(),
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
