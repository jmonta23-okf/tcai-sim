/**
 * glossarySearch.ts — cerca al glossari insensible a majúscules i accents.
 *
 * Normalitza amb `NFD` i elimina els diacrítics, de manera que «radiaciò»,
 * «RADIACIO» i «Radiació» troben el mateix terme. També cerca dins les
 * definicions i els equivalents en castellà/anglès.
 */

import type { GlossaryTerm } from '../config/simulatorConfig';

/** Minúscules, sense accents ni espais sobrants. */
export function normalizeSearchText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Cert si algun camp del terme conté la consulta normalitzada. */
export function matchesGlossaryTerm(term: GlossaryTerm, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const camps = [term.ca, term.es ?? '', term.en ?? '', term.definition];
  return camps.some((camp) => normalizeSearchText(camp).includes(q));
}

/** Filtra la llista de termes pel text de cerca (buit = tots). */
export function filterGlossaryTerms<T extends GlossaryTerm>(
  terms: readonly T[],
  query: string
): T[] {
  if (normalizeSearchText(query) === '') return [...terms];
  return terms.filter((term) => matchesGlossaryTerm(term, query));
}
