import { describe, expect, it } from 'vitest';
import {
  ExportPayloadV1Schema,
  REFLECTION_MAX,
  buildAggregatedCsv,
  createExportPayload,
  dedupeLogs,
  dedupePayloads,
  meanDurationMs,
  parseExportJson,
  parseExportPayload,
  sanitizeStudentId,
  type ActionLog,
} from '../exportSchema';

const baseLog = (over: Partial<ActionLog> = {}): ActionLog => ({
  studentId: 'A01',
  moduleId: 'demo',
  action: 'demo_check',
  timestamp: '2026-12-01T10:00:00.000Z',
  durationMs: 1500,
  ...over,
});

describe('createExportPayload (v1)', () => {
  it('és anonimitzat per defecte: sense studentAlias i amb anonymized true', () => {
    const payload = createExportPayload({
      studentId: 'a01',
      studentAlias: 'Nom Real',
      logs: [baseLog()],
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    expect(payload.schemaVersion).toBe(1);
    expect(payload.studentId).toBe('A01');
    expect(payload.anonymized).toBe(true);
    expect('studentAlias' in payload).toBe(false);
    expect(payload.exportedAt).toBe('2026-12-01T10:05:00.000Z');
    expect(payload.logs).toHaveLength(1);
  });

  it('només inclou studentAlias si es desactiva expressament l’anonimització', () => {
    const payload = createExportPayload({
      studentId: 'A02',
      studentAlias: 'Nom Cognom',
      anonymized: false,
      logs: [],
    });
    expect(payload.anonymized).toBe(false);
    expect(payload.studentAlias).toBe('Nom Cognom');
  });

  it('deduplica els logs en construir el payload', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [baseLog(), baseLog(), baseLog({ action: 'module_complete' })],
    });
    expect(payload.logs).toHaveLength(2);
  });
});

describe('ExportPayloadV1Schema', () => {
  const valid = {
    schemaVersion: 1,
    exportedAt: '2026-12-01T10:00:00.000Z',
    studentId: 'A01',
    logs: [],
  };

  it('accepta una reflexió de fins a 1.000 caràcters', () => {
    const res = ExportPayloadV1Schema.safeParse({
      ...valid,
      reflection: 'x'.repeat(REFLECTION_MAX),
    });
    expect(res.success).toBe(true);
  });

  it('rebutja una reflexió de més de 1.000 caràcters', () => {
    const res = ExportPayloadV1Schema.safeParse({
      ...valid,
      reflection: 'x'.repeat(REFLECTION_MAX + 1),
    });
    expect(res.success).toBe(false);
  });

  it('aplica anonymized=true si no s’informa', () => {
    const res = ExportPayloadV1Schema.safeParse(valid);
    expect(res.success).toBe(true);
    if (res.success) expect(res.data.anonymized).toBe(true);
  });

  it('rebutja schemaVersion incorrecte i codi massa curt', () => {
    expect(ExportPayloadV1Schema.safeParse({ ...valid, schemaVersion: 2 }).success).toBe(false);
    expect(ExportPayloadV1Schema.safeParse({ ...valid, studentId: 'A' }).success).toBe(false);
  });
});

describe('parseExportJson / parseExportPayload', () => {
  it('rebutja fitxers corruptes o que no són objectes', () => {
    expect(parseExportJson('{').ok).toBe(false);
    expect(parseExportJson('[]').ok).toBe(false);
    expect(parseExportPayload(null).ok).toBe(false);
    expect(parseExportPayload('text').ok).toBe(false);
  });

  it('retorna errors llegibles per a un JSON vàlid però invàlid segons l’schema', () => {
    const res = parseExportJson(JSON.stringify({ schemaVersion: 1, studentId: 'A01' }));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.join(' ')).toContain('exportedAt');
      expect(res.errors.join(' ')).toContain('logs');
    }
  });

  it('accepta un payload v1 complet', () => {
    const payload = createExportPayload({
      studentId: 'B07',
      logs: [baseLog({ studentId: 'B07' })],
      reflection: 'Reflexió de prova',
    });
    const res = parseExportJson(JSON.stringify(payload));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.studentId).toBe('B07');
      expect(res.payload.reflection).toBe('Reflexió de prova');
    }
  });
});

describe('dedupeLogs i dedupePayloads', () => {
  it('dedupeLogs conserva la primera aparició', () => {
    const logs = [baseLog(), baseLog({ durationMs: 999 }), baseLog({ action: 'altra' })];
    const out = dedupeLogs(logs);
    expect(out).toHaveLength(2);
    expect(out[0].durationMs).toBe(1500);
  });

  it('dedupePayloads conserva l’exportació més recent per codi', () => {
    const old = createExportPayload({
      studentId: 'A01',
      logs: [],
      exportedAt: '2026-12-01T10:00:00.000Z',
    });
    const recent = createExportPayload({
      studentId: 'a01',
      logs: [baseLog()],
      exportedAt: '2026-12-02T10:00:00.000Z',
    });
    const out = dedupePayloads([old, recent]);
    expect(out).toHaveLength(1);
    expect(out[0].exportedAt).toBe('2026-12-02T10:00:00.000Z');
  });
});

describe('buildAggregatedCsv', () => {
  it('comença amb BOM UTF-8, fa servir ; i coma decimal', () => {
    const payload = createExportPayload({
      studentId: 'A01',
      logs: [
        baseLog({ durationMs: 1500 }),
        baseLog({ action: 'module_complete', durationMs: 2500, timestamp: '2026-12-01T10:01:00.000Z' }),
      ],
      reflection: 'M’ha costat la segona part',
      exportedAt: '2026-12-01T10:05:00.000Z',
    });

    const csv = buildAggregatedCsv([payload], new Date('2026-12-01T10:10:00.000Z'));

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Exportat;2026-12-01T10:10:00.000Z');
    expect(csv).toContain('Alumnes;1');
    expect(csv).toContain('Modul;Intents;Errors;Precisio_%;Temps_mitja_s');
    expect(csv).toContain('demo;1;0;100,0;1,5');
    expect(csv).toContain('Codi;NIA;Curs;Intents;Errors;Reintents;Reflexio;Temps_mitja_s');
    expect(csv).toContain('A01;—;;1;0;0;M’ha costat la segona part;1,5');
    expect(csv.split('\r\n').length).toBeGreaterThan(5);
  });

  it('deixa el temps mitjà buit si cap log no porta durationMs', () => {
    const payload = createExportPayload({
      studentId: 'A02',
      logs: [
        {
          studentId: 'A02',
          moduleId: 'demo',
          action: 'demo_check',
          timestamp: '2026-12-01T10:00:00.000Z',
        },
      ],
    });
    const csv = buildAggregatedCsv([payload]);
    expect(csv).toContain('demo;1;0;100,0;');
  });
});

describe('utilitats numèriques', () => {
  it('meanDurationMs ignora logs sense durationMs', () => {
    expect(meanDurationMs([baseLog({ durationMs: 1000 }), baseLog({ action: 'b', durationMs: undefined })])).toBe(1000);
    const noDuration = { ...baseLog() };
    delete noDuration.durationMs;
    expect(meanDurationMs([noDuration])).toBeNull();
  });

  it('sanitizeStudentId normalitza accents, espais i majúscules', () => {
    expect(sanitizeStudentId('  maria josé  ')).toBe('MARIA_JOSE');
    expect(sanitizeStudentId('')).toBe('');
  });
});
