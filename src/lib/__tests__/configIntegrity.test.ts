import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { simulatorConfig } from '../../config/simulatorConfig';

const ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.json', '.html', '.svg']);

function collectFiles(dir: string, skipTests: boolean): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === 'coverage') continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (skipTests && entry === '__tests__') continue;
      out.push(...collectFiles(full, skipTests));
    } else if (SCAN_EXTENSIONS.has(extname(entry))) {
      out.push(full);
    }
  }
  return out;
}

/** Rastres que NO poden quedar-se al simulador. */
const FORBIDDEN: { token: string; label: string; caseInsensitive?: boolean }[] = [
  { token: 'FARMA', label: 'restes d’un altre simulador' },
  { token: 'ODONTO', label: 'restes d’un altre simulador' },
  { token: 'SIS-DAS', label: 'restes d’un altre simulador' },
  { token: 'xtec', label: 'domini escolar', caseInsensitive: true },
  { token: '192.168.', label: 'IP interna' },
  { token: 'fonts.googleapis.com', label: 'Google Fonts externes', caseInsensitive: true },
  { token: 'jmonta23-pixel', label: 'usuari antic de GitHub', caseInsensitive: true },
  { token: '@rolldown/binding', label: 'binding de plataforma' },
];

describe('configIntegrity: cap resta d’altres projectes', () => {
  const files = [
    ...collectFiles(join(ROOT, 'src'), true),
    ...collectFiles(join(ROOT, 'public'), false),
    join(ROOT, 'index.html'),
    join(ROOT, 'vite.config.ts'),
    join(ROOT, 'package.json'),
  ];

  it('hi ha fitxers per escanejar', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  for (const { token, label, caseInsensitive } of FORBIDDEN) {
    it(`0 aparicions de «${token}» (${label})`, () => {
      const needle = caseInsensitive ? token.toLowerCase() : token;
      const hits = files.filter((file) => {
        const text = readFileSync(file, 'utf8');
        const haystack = caseInsensitive ? text.toLowerCase() : text;
        return haystack.includes(needle);
      });
      expect(hits).toEqual([]);
    });
  }

  it('cap fitxer de codi conté Google Fonts ni IPs internes', () => {
    const sources = collectFiles(join(ROOT, 'src'), true).map((f) => readFileSync(f, 'utf8'));
    const joined = sources.join('\n');
    expect(joined).not.toMatch(/fonts\.googleapis\.com/);
    expect(joined).not.toMatch(/fonts\.gstatic\.com/);
    expect(joined).not.toMatch(/192\.168\.\d+\.\d+/);
  });
});

describe('configIntegrity: simulatorConfig de TCAI-SIM', () => {
  it('identitat bàsica completa', () => {
    expect(simulatorConfig.id).toBe('tcai-sim');
    expect(simulatorConfig.name).toContain('TCAI-SIM');
    expect(simulatorConfig.version).toBe('1.3.0');
    expect(simulatorConfig.cycleCode).toBe('TCAI');
    expect(simulatorConfig.cycle).toContain('Cures Auxiliars d’Infermeria');
    expect(simulatorConfig.okfNodeId).toBe('TCAI-SIM-01');
    expect(simulatorConfig.dataReferenceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(simulatorConfig.repoUrl).toBe('https://github.com/jmonta23-okf/tcai-sim');
    expect(simulatorConfig.demoUrl.startsWith('https://')).toBe(true);
  });

  it('les 7 estacions més el panell docent amb rols vàlids', () => {
    const stations = simulatorConfig.modules.filter((m) => m.id !== 'teacher');
    expect(stations).toHaveLength(7);
    expect(stations.map((m) => m.id)).toEqual([
      'residus',
      'mans-epi',
      'constants',
      'esterilitzacio',
      'odontograma',
      'trap-cases',
      'audit-ai',
    ]);
    for (const mod of simulatorConfig.modules) {
      expect(mod.route.startsWith('/')).toBe(true);
      expect(mod.allowedRoles.length).toBeGreaterThan(0);
      expect(Array.isArray(mod.otTags)).toBe(true);
      for (const role of mod.allowedRoles) {
        expect(['student', 'teacher']).toContain(role);
      }
    }
    const teacher = simulatorConfig.modules.find((m) => m.id === 'teacher');
    expect(teacher?.allowedRoles).toEqual(['teacher']);
  });

  it('glossari TCAI de 24 termes', () => {
    expect(simulatorConfig.glossaryTerms).toHaveLength(24);
    expect(simulatorConfig.glossaryTerms.length).toBeGreaterThanOrEqual(20);
    for (const term of simulatorConfig.glossaryTerms) {
      expect(term.ca.length).toBeGreaterThan(1);
      expect(term.definition.length).toBeGreaterThan(30);
    }
    const text = JSON.stringify(simulatorConfig.glossaryTerms);
    for (const term of ['FEFO', 'Spaulding', 'UPP / LPP', 'FDI', 'MPOC', 'NANDA / NOC / NIC', 'LOPS 44/2003']) {
      expect(text).toContain(term);
    }
  });

  it('referències oficials suficients amb URL https', () => {
    expect(simulatorConfig.sampleReferences.length).toBeGreaterThanOrEqual(8);
    for (const ref of simulatorConfig.sampleReferences) {
      expect(ref.url?.startsWith('https://')).toBe(true);
      expect(ref.title.length).toBeGreaterThan(5);
    }
  });

  it('PIN docent per defecte 1234', () => {
    expect(simulatorConfig.defaultTeacherPinFallback).toBe('1234');
  });
});

describe('configIntegrity: package.json', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
    name: string;
    version: string;
    license: string;
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    scripts: Record<string, string>;
  };

  it('metadades i llicència GPL-3.0-only', () => {
    expect(pkg.name).toBe('tcai-sim');
    expect(pkg.version).toBe('1.3.0');
    expect(pkg.license).toBe('GPL-3.0-only');
  });

  it('sense react-hook-form, three ni bindings de plataforma a dependencies', () => {
    const deps = Object.keys(pkg.dependencies);
    expect(deps).not.toContain('react-hook-form');
    expect(deps).not.toContain('three');
    expect(deps.some((d) => d.startsWith('@rolldown/binding'))).toBe(false);
    expect(deps.some((d) => d.startsWith('@rollup/rollup'))).toBe(false);
  });

  it('stack esperat present', () => {
    for (const dep of ['react', 'react-dom', 'dexie', 'zustand', 'zod', 'recharts', 'lucide-react']) {
      expect(pkg.dependencies[dep]).toBeTruthy();
    }
    for (const dep of ['vite', 'typescript', 'tailwindcss', '@tailwindcss/vite', 'vitest', 'eslint']) {
      expect(pkg.devDependencies[dep]).toBeTruthy();
    }
    expect(pkg.scripts.build).toBe('tsc -b && vite build');
  });
});
