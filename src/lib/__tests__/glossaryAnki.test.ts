import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';
import { ANKI_FILENAME, ankiFront, buildAnkiTsv, sanitizeAnkiCell } from '../glossaryAnki';

const terms = simulatorConfig.glossaryTerms;

describe('sanitizeAnkiCell', () => {
  it('col·lapsa tabuladors i salts de línia a un espai', () => {
    expect(sanitizeAnkiCell('línia 1\nlínia 2\tamb tab')).toBe('línia 1 línia 2 amb tab');
    expect(sanitizeAnkiCell('  espais   dobles  ')).toBe('espais dobles');
  });
});

describe('ankiFront', () => {
  it('inclou els equivalents en castellà i anglès si hi són', () => {
    const spaulding = terms.find((t) => t.ca === 'Spaulding');
    expect(spaulding).toBeDefined();
    if (!spaulding) return;
    expect(ankiFront(spaulding)).toContain('Spaulding');
    expect(ankiFront(spaulding)).toContain('Clasificación de Spaulding');
  });
});

describe('buildAnkiTsv', () => {
  it('comença amb BOM UTF-8', () => {
    const tsv = buildAnkiTsv(terms);
    expect(tsv.charCodeAt(0)).toBe(0xfeff);
  });

  it('genera una línia per terme amb exactament 2 columnes separades per tabulador', () => {
    const tsv = buildAnkiTsv(terms);
    const lines = tsv.slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(terms.length);
    for (const line of lines) {
      const cols = line.split('\t');
      expect(cols).toHaveLength(2);
      expect(cols[0].trim().length).toBeGreaterThan(0);
      expect(cols[1].trim().length).toBeGreaterThan(0);
      expect(line).not.toContain('\r');
    }
  });

  it('cap cel·la no conté salts de línia ni tabuladors interns', () => {
    const messy = [
      {
        ca: 'Terme\namb salt',
        definition: 'Definició\tamb tabulador\ni salt de línia.',
      },
    ];
    const tsv = buildAnkiTsv(messy);
    const lines = tsv.slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(1);
    expect(lines[0].split('\t')).toHaveLength(2);
    expect(lines[0]).not.toContain('\r');
  });

  it('el nom de fitxer és el previst', () => {
    expect(ANKI_FILENAME).toBe('tcai-sim-glossari-anki.tsv');
  });

  it('el glossari complet (24 termes) s’exporta sencer', () => {
    const tsv = buildAnkiTsv(terms);
    const lines = tsv.slice(1).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(24);
  });
});
