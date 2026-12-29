import { describe, expect, it, vi } from 'vitest';
import {
  clearCachesSafe,
  defaultPanicEnv,
  defaultStudentPanicEnv,
  deleteIndexedDbSafe,
  executePanicRgpd,
  executeStudentPanic,
  type PanicEnv,
  type StudentPanicEnv,
} from '../panicRgpd';
import { db } from '../db';
import { STORAGE_PREFIX, simulatorConfig } from '../../config/simulatorConfig';
import { attemptStorageKey } from '../attemptStore';
import { reflectionKey } from '../reflection';

function makeEnv(overrides: Partial<PanicEnv> = {}): PanicEnv {
  return {
    deleteDatabase: vi.fn(async () => undefined),
    clearLocalStorage: vi.fn(),
    clearSessionStorage: vi.fn(),
    clearCaches: vi.fn(async () => 3),
    ...overrides,
  };
}

describe('executePanicRgpd', () => {
  it('esborra IndexedDB, localStorage, sessionStorage i cachés en ordre', async () => {
    const order: string[] = [];
    const env = makeEnv({
      deleteDatabase: vi.fn(async () => {
        order.push('idb');
      }),
      clearLocalStorage: vi.fn(() => {
        order.push('local');
      }),
      clearSessionStorage: vi.fn(() => {
        order.push('session');
      }),
      clearCaches: vi.fn(async () => {
        order.push('caches');
        return 2;
      }),
    });

    const report = await executePanicRgpd(env);

    expect(report).toEqual({
      indexedDb: true,
      localStorage: true,
      sessionStorage: true,
      cachesDeleted: 2,
      errors: [],
    });
    expect(order).toEqual(['idb', 'local', 'session', 'caches']);
  });

  it('continua si una part falla i ho registra a errors', async () => {
    const env = makeEnv({
      deleteDatabase: vi.fn(async () => {
        throw new Error('bloquejada');
      }),
      clearCaches: vi.fn(async () => {
        throw new Error('sense cache storage');
      }),
    });

    const report = await executePanicRgpd(env);

    expect(report.indexedDb).toBe(false);
    expect(report.localStorage).toBe(true);
    expect(report.sessionStorage).toBe(true);
    expect(report.cachesDeleted).toBe(0);
    expect(report.errors.join(' ')).toContain('IndexedDB');
    expect(report.errors.join(' ')).toContain('caches');
  });

  it('és idempotent: dues execucions donen el mateix informe', async () => {
    const env = makeEnv();
    const a = await executePanicRgpd(env);
    const b = await executePanicRgpd(env);
    expect(a).toEqual(b);
    expect(env.deleteDatabase).toHaveBeenCalledTimes(2);
  });
});


describe('Pànic de l’alumne actiu vs Pànic global del docent', () => {
  it('l’alumne esborra només les seves dades i no toca les del docent ni les d’altres alumnes', async () => {
    const data = new Map<string, string>([
      [reflectionKey('A01'), 'reflexió A01'],
      [attemptStorageKey('A01'), '{}'],
      [attemptStorageKey('A02'), '{}'],
      [reflectionKey('A02'), 'reflexió A02'],
      [`${STORAGE_PREFIX}-auth`, '{"state":{}}'],
      [`${simulatorConfig.id}:custom-cases`, '{"aiAuditCases":[]}'],
      [`${STORAGE_PREFIX}:classroom-pack:${simulatorConfig.id}`, '{}'],
      [`${STORAGE_PREFIX}:alias-nia`, 'A01:NIA-001'],
    ]);
    vi.stubGlobal('localStorage', {
      removeItem: (key: string) => {
        data.delete(key);
      },
    });

    defaultStudentPanicEnv('A01').clearStudentLocal();

    expect(data.has(reflectionKey('A01'))).toBe(false);
    expect(data.has(attemptStorageKey('A01'))).toBe(false);
    expect(data.has(`${STORAGE_PREFIX}-auth`)).toBe(false);
    expect(data.has(attemptStorageKey('A02'))).toBe(true);
    expect(data.has(reflectionKey('A02'))).toBe(true);
    expect(data.has(`${simulatorConfig.id}:custom-cases`)).toBe(true);
    expect(data.has(`${STORAGE_PREFIX}:alias-nia`)).toBe(true);
    // El classroom-pack es conserva en un pànic individual (ordinador compartit).
    expect(data.has(`${STORAGE_PREFIX}:classroom-pack:${simulatorConfig.id}`)).toBe(true);
    vi.unstubAllGlobals();
  });

  it('el pànic de l’alumne no esborra cachés ni sessionStorage (només dades del codi actiu)', async () => {
    const studentEnv: StudentPanicEnv = {
      deleteStudentData: vi.fn(async () => undefined),
      clearStudentLocal: vi.fn(),
    };
    const report = await executeStudentPanic('A01', studentEnv);
    expect(report).toEqual({ indexedDb: true, localStorage: true, errors: [] });
    expect(studentEnv.deleteStudentData).toHaveBeenCalledTimes(1);
    expect(studentEnv.clearStudentLocal).toHaveBeenCalledTimes(1);
  });

  it('el pànic global (només docent) sí que esborra tot el navegador', async () => {
    const env = makeEnv();
    const report = await executePanicRgpd(env);
    expect(report.indexedDb).toBe(true);
    expect(report.localStorage).toBe(true);
    expect(report.sessionStorage).toBe(true);
    expect(report.cachesDeleted).toBe(3);
  });
});


describe('P1 · camí real d’error de deleteIndexedDbSafe / clearCachesSafe', () => {
  it('deleteIndexedDbSafe retorna false i recull l’error si db.delete falla', async () => {
    const spy = vi.spyOn(db, 'delete').mockRejectedValueOnce(new Error('boom IndexedDB'));
    const errors: string[] = [];
    const ok = await deleteIndexedDbSafe(errors);
    spy.mockRestore();
    expect(ok).toBe(false);
    expect(errors.join(' ')).toContain('boom IndexedDB');
  });

  it('clearCachesSafe retorna 0 i recull l’error si cacheStorage.keys falla', async () => {
    const errors: string[] = [];
    const failing = {
      keys: async () => {
        throw new Error('caches trencades');
      },
      delete: async () => true,
    } as unknown as Pick<CacheStorage, 'keys' | 'delete'>;
    const deleted = await clearCachesSafe(errors, failing);
    expect(deleted).toBe(0);
    expect(errors.join(' ')).toContain('caches trencades');
  });

  it('defaultPanicEnv.deleteDatabase llança si deleteIndexedDbSafe falla (no retorna falsament èxit)', async () => {
    const spy = vi.spyOn(db, 'delete').mockRejectedValueOnce(new Error('boom real'));
    await expect(defaultPanicEnv.deleteDatabase()).rejects.toThrow(/boom real/);
    spy.mockRestore();
  });

  it('defaultPanicEnv.clearCaches llança si clearCachesSafe recull errors', async () => {
    const original = globalThis.caches;
    const failingCaches = {
      keys: async () => {
        throw new Error('cache error');
      },
      delete: async () => true,
    } as unknown as CacheStorage;
    Object.defineProperty(globalThis, 'caches', { value: failingCaches, configurable: true });
    try {
      await expect(defaultPanicEnv.clearCaches()).rejects.toThrow(/cache error/);
    } finally {
      Object.defineProperty(globalThis, 'caches', { value: original, configurable: true });
    }
  });
});
