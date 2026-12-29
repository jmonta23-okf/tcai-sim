/**
 * attemptStore.ts — persistència local dels intents i de les Línies Vermelles
 * per `studentId + caseId`.
 *
 * Canviar de pestanya o recarregar la pàgina NO esborra una Línia Vermella ni
 * reinicia el comptador d'intents: l'estat viu a `localStorage` (o en memòria
 * si el navegador no el permet). Un cas amb Línia Vermella queda "actiu"
 * fins que es resol superant-lo en un intent posterior.
 */

import { STORAGE_PREFIX, simulatorConfig } from '../config/simulatorConfig';
import { nowMs } from './clock';

export interface CaseAttemptState {
  /** Nombre d'intents registrats per a aquest cas. */
  attempts: number;
  /** Cert si alguna vegada s'ha disparat una Línia Vermella en aquest cas. */
  redLineTriggered: boolean;
  /** Cert si, després de la Línia Vermella, el cas s'ha resolt superant-lo. */
  redLineResolved: boolean;
  /** Resultat de l'últim intent (null = encara cap). */
  lastPassed: boolean | null;
  /** Data ISO de l'últim intent. */
  updatedAt: string;
}

export type AttemptMap = Record<string, CaseAttemptState>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const EMPTY_ATTEMPT_STATE: CaseAttemptState = {
  attempts: 0,
  redLineTriggered: false,
  redLineResolved: false,
  lastPassed: null,
  updatedAt: '',
};

/** Cert si el cas té una Línia Vermella sense resoldre. */
export function hasActiveRedLine(state: CaseAttemptState | undefined): boolean {
  return state !== undefined && state.redLineTriggered && !state.redLineResolved;
}

/** Estat següent d'un cas després d'un intent (funció pura). */
export function nextAttemptState(
  previous: CaseAttemptState | undefined,
  outcome: { passed: boolean; redLine: boolean },
  nowIso: string
): CaseAttemptState {
  const prev = previous ?? EMPTY_ATTEMPT_STATE;
  const redLineTriggered = prev.redLineTriggered || outcome.redLine;
  const redLineResolved = outcome.redLine
    ? false
    : prev.redLineTriggered
      ? prev.redLineResolved || outcome.passed
      : false;
  return {
    attempts: prev.attempts + 1,
    redLineTriggered,
    redLineResolved,
    lastPassed: outcome.passed,
    updatedAt: nowIso,
  };
}

export interface AttemptStore {
  read(studentId: string): AttemptMap;
  get(studentId: string, caseId: string): CaseAttemptState | undefined;
  recordAttempt(
    studentId: string,
    caseId: string,
    outcome: { passed: boolean; redLine: boolean }
  ): { state: CaseAttemptState; isRetry: boolean; attemptNumber: number };
  clear(studentId?: string): void;
}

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

/** Emmagatzematge per defecte: localStorage del navegador o memòria. */
export function defaultStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* mode privat o sense accés: es fa servir memòria */
  }
  return memoryStorage();
}

const storageKey = (studentId: string): string =>
  `${STORAGE_PREFIX}:attempts:${simulatorConfig.id}:${studentId.trim().toUpperCase()}`;

/** Clau de `localStorage` dels intents d'un alumne (també l'usa el Pànic RGPD). */
export function attemptStorageKey(studentId: string): string {
  return storageKey(studentId);
}

/** Crea un magatzem d'intents sobre una implementació de StorageLike. */
export function createAttemptStore(storage: StorageLike): AttemptStore {
  const read = (studentId: string): AttemptMap => {
    try {
      const raw = storage.getItem(storageKey(studentId));
      if (!raw) return {};
      const parsed: unknown = JSON.parse(raw);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return parsed as AttemptMap;
    } catch {
      return {};
    }
  };

  const write = (studentId: string, map: AttemptMap): void => {
    try {
      storage.setItem(storageKey(studentId), JSON.stringify(map));
    } catch {
      /* quota exhaurida: l'estat queda només en memòria de la vista */
    }
  };

  return {
    read,
    get: (studentId, caseId) => read(studentId)[caseId],
    recordAttempt: (studentId, caseId, outcome) => {
      const map = read(studentId);
      const previous = map[caseId];
      const isRetry = (previous?.attempts ?? 0) > 0;
      const state = nextAttemptState(previous, outcome, new Date(nowMs()).toISOString());
      map[caseId] = state;
      write(studentId, map);
      return { state, isRetry, attemptNumber: state.attempts };
    },
    clear: (studentId) => {
      if (!studentId) return;
      try {
        storage.removeItem(storageKey(studentId));
      } catch {
        /* res a fer */
      }
    },
  };
}

/** Magatzem d'intents per defecte de l'aplicació. */
export const attemptStore: AttemptStore = createAttemptStore(defaultStorage());
