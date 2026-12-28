import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { filterGlossaryTerms, matchesGlossaryTerm, normalizeSearchText } from '../glossarySearch';

const terms = simulatorConfig.glossaryTerms;

describe('normalizeSearchText', () => {
  it('passa a minúscules i treu accents (NFD)', () => {
    expect(normalizeSearchText('  RADIACIÓ  ')).toBe('radiacio');
    expect(normalizeSearchText('Àèìòù')).toBe('aeiou');
    expect(normalizeSearchText('Traçabilitat')).toBe('tracabilitat');
  });
});

describe('filterGlossaryTerms (glossari TCAI)', () => {
  it('el glossari té com a mínim 20 termes amb definició', () => {
    expect(terms.length).toBeGreaterThanOrEqual(20);
    for (const term of terms) {
      expect(term.definition.length).toBeGreaterThan(30);
    }
  });

  it('troba el mateix terme amb majúscules o accents diferents', () => {
    expect(filterGlossaryTerms(terms, 'spaulding').some((t) => t.ca === 'Spaulding')).toBe(true);
    expect(filterGlossaryTerms(terms, 'SPAULDING').some((t) => t.ca === 'Spaulding')).toBe(true);
    expect(filterGlossaryTerms(terms, 'tracabilitat').some((t) => t.ca.startsWith('Traçabilitat'))).toBe(true);
    expect(filterGlossaryTerms(terms, 'traçabilitat').some((t) => t.ca.startsWith('Traçabilitat'))).toBe(true);
  });

  it('cerca també dins les definicions i els equivalents', () => {
    expect(filterGlossaryTerms(terms, 'haldane').length).toBeGreaterThanOrEqual(1);
    expect(filterGlossaryTerms(terms, 'COPD').length).toBeGreaterThanOrEqual(1);
    expect(filterGlossaryTerms(terms, 'first expired').length).toBeGreaterThanOrEqual(1);
    expect(filterGlossaryTerms(terms, 'hidrosoluble').length).toBeGreaterThanOrEqual(1);
    expect(filterGlossaryTerms(terms, 'pressió').length).toBeGreaterThanOrEqual(1);
  });

  it('amb consulta buida retorna tots els termes (còpia)', () => {
    const all = filterGlossaryTerms(terms, '');
    expect(all).toHaveLength(terms.length);
    expect(all).not.toBe(terms);
  });

  it('retorna buit si no hi ha cap coincidència', () => {
    expect(filterGlossaryTerms(terms, 'zzzz-no-existeix')).toEqual([]);
  });

  it('matchesGlossaryTerm és coherent amb el filtre', () => {
    const spaulding = terms.find((t) => t.ca === 'Spaulding');
    expect(spaulding).toBeDefined();
    if (!spaulding) return;
    expect(matchesGlossaryTerm(spaulding, 'esterilització')).toBe(true);
    expect(matchesGlossaryTerm(spaulding, 'inexistent')).toBe(false);
  });
});
