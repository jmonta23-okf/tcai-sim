/**
 * db.ts — base de dades local mínima (Dexie v1).
 *
 * · `actionLogs`: evidències reals de l'alumnat (una fila per acció).
 * · `aliasToNiaMap`: mapa auxiliar DOCENT àlies ↔ NIA. És només local del
 *   navegador del docent i no s'exporta mai amb els payloads de l'alumnat;
 *   no s'hi ha de guardar cap DNI ni cap dada identificativa en clar.
 */

import Dexie, { type Table } from 'dexie';
import type { ActionLog } from './exportSchema';

export interface LogRow extends ActionLog {
  /** Clau autoincremental d'IndexedDB. */
  id?: number;
}

export interface AliasNiaRow {
  /** Àlies/codi d'alumne (clau primària). */
  alias: string;
  /** Número d'Identificació de l'Alumne (NIA) — dada personal identificativa, mai DNI. */
  nia: string;
  /** Data ISO de l'última modificació. */
  updatedAt: string;
}

export class SanitatSimDB extends Dexie {
  actionLogs!: Table<LogRow, number>;
  aliasToNiaMap!: Table<AliasNiaRow, string>;

  constructor() {
    super('SanitatSimDB');
    this.version(1).stores({
      actionLogs: '++id, studentId, moduleId, timestamp',
      aliasToNiaMap: 'alias, nia',
    });
  }
}

export const db = new SanitatSimDB();
