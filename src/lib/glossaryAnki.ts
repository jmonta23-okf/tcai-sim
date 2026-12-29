/**
 * glossaryAnki.ts — exportació del glossari per a Anki (.tsv).
 *
 * Format: UTF-8 amb BOM, una targeta per línia, dues columnes separades per
 * tabulador (front → back). Sense salts de línia ni tabuladors dins de les
 * cel·les (es col·lapsen a un espai). El nom del fitxer deriva de
 * `simulatorConfig.id`. Cap dependència externa.
 */

import { simulatorConfig } from '../config/simulatorConfig';
import type { GlossaryTerm } from '../config/simulatorConfig';

export const ANKI_FILENAME = `${simulatorConfig.id}-glossari-anki.tsv`;

/**
 * Col·lapsa tabuladors i salts de línia a un sol espai i neutralitza fórmules
 * (=, +, -, @) prefixant un `'` perquè Anki/Excel no les interpreti.
 */
export function sanitizeAnkiCell(value: string): string {
  const clean = String(value ?? '')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return /^[=+\-@]/.test(clean) ? `'${clean}` : clean;
}

/** Text de la cara frontal: terme català i, si n'hi ha, equivalents. */
export function ankiFront(term: GlossaryTerm): string {
  const aliases = [term.es, term.en].filter((v): v is string => Boolean(v && v.trim()));
  return aliases.length > 0 ? `${term.ca} (${aliases.join(' · ')})` : term.ca;
}

/** Construeix el TSV complet amb BOM UTF-8. */
export function buildAnkiTsv(terms: readonly GlossaryTerm[]): string {
  const lines = terms.map((term) => {
    const front = sanitizeAnkiCell(ankiFront(term));
    const back = sanitizeAnkiCell(term.definition);
    return `${front}\t${back}`;
  });
  return `\uFEFF${lines.join('\n')}\n`;
}
