import { describe, expect, it, vi } from 'vitest';
import { executePanicRgpd, type PanicEnv } from '../panicRgpd';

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
