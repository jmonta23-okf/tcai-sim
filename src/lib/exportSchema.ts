/**
 * exportSchema.ts — contracte d'exportació/importació (zod) entre l'alumne i el docent.
 *
 * · `ExportPayloadV1Schema` és el format actual (schemaVersion: 1).
 * · L'exportació és PSEUDONIMITZADA PER DEFECTE: només hi viatja `studentId`
 *   (codi/àlies) i la reflexió; el camp `studentAlias` només s'inclou si
 *   algú desactiva expressament la pseudonimització (i afegeix l'àlies).
 * · Tot és pur (sense IndexedDB) per poder-ho testar amb vitest.
 */

import { z } from 'zod';
import { simulatorConfig } from '../config/simulatorConfig';
import { gradableLogs, summarizeAttempts } from './analytics';
import { isValidStudentCode, validateStudentCode } from './studentCode';

export const SCHEMA_VERSION = 1;
export const REFLECTION_MAX = 1000;

/** Registre d'una acció real de l'alumne (evidència, no clic ornamental). */
export const ActionLogSchema = z.object({
  studentId: z
    .string()
    .min(2, 'El codi d’alumne ha de tenir com a mínim 2 caràcters')
    .max(40, 'El codi d’alumne és massa llarg'),
  moduleId: z.string().min(1).max(60),
  action: z.string().min(1).max(80),
  timestamp: z.string().min(1).max(40),
  isError: z.boolean().optional(),
  durationMs: z.number().nonnegative().optional(),
  details: z.string().max(600).optional(),
  /** 'graded_attempt' (compta per a la precisió) o 'system_event' (no compta). */
  eventType: z.enum(['graded_attempt', 'system_event']).optional(),
  /** Cert si l'intent és un reintent d'un cas ja intentat. */
  isRetry: z.boolean().optional(),
  /** Identificador del cas/intent avaluable (per exigir varietat d'insígnies). */
  caseId: z.string().min(1).max(80).optional(),
  /** Etiquetes curriculars de l'activitat (RA1, OT1…). */
  curriculumTags: z.array(z.string().min(1).max(40)).max(8).optional(),
  /** Identificador d'origen quan el registre ve de fusionar sessions. */
  origin: z.string().min(1).max(80).optional(),
});

export type ActionLog = z.infer<typeof ActionLogSchema>;

/** Format actual del payload (v1). */
export const ExportPayloadV1Schema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.string().min(1, 'Falta la data d’exportació').max(40),
  studentId: z
    .string()
    .min(2, 'El codi d’alumne ha de tenir com a mínim 2 caràcters')
    .max(40, 'El codi d’alumne és massa llarg'),
  course: z.string().max(40).optional(),
  /** Nom o àlies escrit per l'alumne: només quan `anonymized` és false. */
  studentAlias: z.string().min(1).max(120).optional(),
  /** Per defecte true: si no s'informa, es considera pseudonimitzat (només codi/àlies). */
  anonymized: z.boolean().default(true),
  reflection: z
    .string()
    .max(REFLECTION_MAX, 'La reflexió no pot superar els 1.000 caràcters')
    .optional(),
  logs: z.array(ActionLogSchema).max(50000),
  simulator: z.object({ id: z.string().min(1), version: z.string().min(1) }).optional(),
});

export type ExportPayloadV1 = z.infer<typeof ExportPayloadV1Schema>;

/**
 * Neteja un codi/àlies d'alumne: sense accents, en majúscules i només
 * [A-Z0-9_-], màx. 12. Retorna cadena buida si el resultat no és un codi
 * pseudonimitzat vàlid (DNI/NIE, noms amb punts o espais, etc.).
 */
export function sanitizeStudentId(raw: string): string {
  const clean = String(raw ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .toUpperCase();
  if (!isValidStudentCode(clean)) return '';
  return clean;
}

export interface CreateExportParams {
  studentId: string;
  course?: string;
  studentAlias?: string;
  reflection?: string;
  logs: ActionLog[];
  /** Per defecte true: s'omet `studentAlias`. */
  anonymized?: boolean;
  exportedAt?: string;
  /** Permet simular una altra configuració (tests de plantilla derivada). */
  simulator?: { id: string; version: string };
}

/**
 * Construeix i valida un ExportPayloadV1 (pseudonimització per defecte: només
 * codi/àlies). Si el codi és buit o invàlid després de `sanitizeStudentId`,
 * el `studentId` del payload passa a ser la marca pseudonimitzada `'ANONIM'`
 * (mai un nom real ni un identificador personal).
 */
export function createExportPayload(params: CreateExportParams): ExportPayloadV1 {
  const anonymized = params.anonymized ?? true;
  const reflection = (params.reflection ?? '').trim();
  const studentId = sanitizeStudentId(params.studentId) || 'ANONIM';

  const base = {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: params.exportedAt ?? new Date().toISOString(),
    studentId,
    anonymized,
    logs: dedupeLogs(params.logs),
    simulator: params.simulator ?? { id: simulatorConfig.id, version: simulatorConfig.version },
  };

  const payload = {
    ...base,
    ...(params.course ? { course: params.course } : {}),
    ...(!anonymized && params.studentAlias ? { studentAlias: params.studentAlias } : {}),
    ...(reflection ? { reflection: reflection.slice(0, REFLECTION_MAX) } : {}),
  };

  return ExportPayloadV1Schema.parse(payload);
}

const issueToText = (issue: { path: ReadonlyArray<PropertyKey>; message: string }): string => {
  const camp = issue.path.length > 0 ? issue.path.map(String).join('.') : '(arrel)';
  return `${camp}: ${issue.message}`;
};

export type ParseResult =
  | { ok: true; payload: ExportPayloadV1; warnings: string[] }
  | { ok: false; errors: string[] };

/** Valida un objecte ja desserialitzat contra el schema v1. */
export function parseExportPayload(input: unknown): ParseResult {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, errors: ['El contingut no és un objecte JSON vàlid.'] };
  }
  const res = ExportPayloadV1Schema.safeParse(input);
  if (!res.success) {
    return { ok: false, errors: res.error.issues.map(issueToText) };
  }
  const warnings: string[] = [];
  const id = res.data.studentId;
  if (id !== 'ANONIM') {
    const codeError = validateStudentCode(id);
    if (codeError !== null) {
      warnings.push(
        `El codi d'alumne «${id}» no segueix el format recomanat (${codeError}): revisa'l abans de compartir-lo.`
      );
    }
  }
  return { ok: true, payload: res.data, warnings };
}

/** Valida un text JSON (fitxer importat) contra el schema v1. */
export function parseExportJson(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El fitxer no és un JSON vàlid.'] };
  }
  return parseExportPayload(data);
}

/** Clau d'identitat d'un log per deduplicar (no hi ha `id` estable). */
export function logKey(log: ActionLog): string {
  return [
    log.studentId.trim().toUpperCase(),
    log.moduleId,
    log.action,
    log.timestamp,
    log.isError ? 'E' : 'O',
    log.caseId ?? '',
  ].join('|');
}

/** Deduplica logs conservant la primera aparició (ordre d'entrada). */
export function dedupeLogs(logs: readonly ActionLog[]): ActionLog[] {
  const seen = new Set<string>();
  const out: ActionLog[] = [];
  for (const log of logs) {
    const key = logKey(log);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(log);
  }
  return out;
}

const timeOf = (iso: string): number => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

export interface PayloadCollision {
  studentId: string;
  /** Instants d'exportació (una per fitxer d'origen) que s'han fusionat. */
  sources: string[];
  /** Nombre de logs nous aportats pels fitxers posteriors. */
  addedLogs: number;
}

export interface MergePayloadsResult {
  payloads: ExportPayloadV1[];
  collisions: PayloadCollision[];
}

/**
 * Fusiona payloads del mateix `studentId` sense perdre evidències:
 * deduplica els logs per `logKey`, conserva la reflexió i el curs més
 * recents, i marca cada log amb `origin` (l'`exportedAt` del fitxer d'on ve)
 * quan hi ha més d'un fitxer. Retorna també la llista de col·lisions perquè
 * el panell docent ho pugui avisar.
 */
export function mergePayloads(payloads: readonly ExportPayloadV1[]): MergePayloadsResult {
  const groups = new Map<string, ExportPayloadV1[]>();
  for (const p of payloads) {
    const key = p.studentId.trim().toUpperCase();
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(p);
    groups.set(key, list);
  }

  const merged: ExportPayloadV1[] = [];
  const collisions: PayloadCollision[] = [];

  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => timeOf(a.exportedAt) - timeOf(b.exportedAt));
    if (sorted.length === 1) {
      merged.push(sorted[0]);
      continue;
    }
    const logs: ActionLog[] = [];
    const seen = new Set<string>();
    const sources: string[] = [];
    let addedLogs = 0;
    sorted.forEach((p, index) => {
      const origin = p.exportedAt || `origen-${index + 1}`;
      sources.push(origin);
      for (const log of dedupeLogs(p.logs)) {
        const key = logKey(log);
        if (seen.has(key)) continue;
        seen.add(key);
        logs.push(log.origin ? log : { ...log, origin });
        if (index > 0) addedLogs += 1;
      }
    });
    const latest = sorted[sorted.length - 1];
    const reflection = [...sorted]
      .reverse()
      .find((p) => (p.reflection ?? '').trim().length > 0)?.reflection;
    const course = [...sorted].reverse().find((p) => p.course)?.course;
    merged.push({
      ...latest,
      logs,
      ...(course ? { course } : {}),
      ...(reflection ? { reflection } : {}),
    });
    // Només és una col·lisió real si els fitxers posteriors aporten logs nous;
    // re-importar el mateix fitxer (addedLogs === 0) no ha d'avisar.
    if (addedLogs > 0) {
      collisions.push({
        studentId: latest.studentId,
        sources: [...new Set(sources)],
        addedLogs,
      });
    }
  }

  return { payloads: merged, collisions };
}

/**
 * Deduplica payloads per `studentId`: fusiona els logs de tots els fitxers
 * (vegeu `mergePayloads`) en lloc de descartar-ne cap en silenci.
 */
export function dedupePayloads(payloads: readonly ExportPayloadV1[]): ExportPayloadV1[] {
  return mergePayloads(payloads).payloads;
}

/** Mitjana de durada (ms) només amb els logs que informen `durationMs`. */
export function meanDurationMs(logs: readonly ActionLog[]): number | null {
  const durations = logs
    .map((l) => l.durationMs)
    .filter((d): d is number => typeof d === 'number' && Number.isFinite(d));
  if (durations.length === 0) return null;
  return durations.reduce((a, b) => a + b, 0) / durations.length;
}

/** Nombre amb coma decimal (format català/espanyol) per a CSV. */
export function formatDecimal(value: number, decimals = 1): string {
  return value.toFixed(decimals).replace('.', ',');
}

/**
 * Cel·la CSV segura: neutralitza la injecció de fórmules (si comença per
 * `=`, `+`, `-`, `@`, tabulador o retorn de carro, s'hi afegeix un `'` davant)
 * i després l'embolica amb cometes si conté separador, cometes o salts.
 */
export function csvCell(value: string): string {
  let v = String(value ?? '');
  // Neutralitza fórmules fins i tot amb espais o salts inicials (" =1+1", "\n=1+1").
  if (/^\s*[=+\-@]/.test(v) || /^[\t\r]/.test(v)) v = `'${v}`;
  return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export interface AggregatedCsvOptions {
  /** Mapa local docent àlies (majúscules) → NIA. Només s'usa si `includeNia`. */
  niaByAlias?: Readonly<Record<string, string>>;
  /**
   * Per defecte false: el CSV surt SENSE columna NIA (dada pseudonimitzada).
   * Amb `includeNia: true` s'afegeix la columna NIA (dada personal identificativa).
   */
  includeNia?: boolean;
}

/**
 * Resum agregat de classe en CSV: BOM UTF-8, separador `;` i coma decimal.
 * · La precisió i els errors només compten els intents avaluables
 *   (`graded_attempt`); els esdeveniments de sistema no alteren el percentatge.
 * · Per defecte SENSE columna NIA (dada pseudonimitzada). Amb
 *   `options.includeNia: true` afegeix la columna `NIA` resolta amb el mapa
 *   local àlies↔NIA del docent (o `—`): és dada personal identificativa.
 * · Totes les cel·les passen per `csvCell` (neutralitza fórmules CSV).
 */
export function buildAggregatedCsv(
  payloads: readonly ExportPayloadV1[],
  exportedAt: Date = new Date(),
  options: AggregatedCsvOptions = {}
): string {
  const lines: string[] = [];
  const moduleIds = [...new Set(payloads.flatMap((p) => p.logs.map((l) => l.moduleId)))].sort();
  const niaByAlias = options.niaByAlias ?? {};
  const includeNia = options.includeNia === true;

  lines.push(`${simulatorConfig.name} · Resum agregat de classe`);
  lines.push(['Exportat', exportedAt.toISOString()].join(';'));
  lines.push(['Alumnes', String(payloads.length)].join(';'));

  lines.push('');
  lines.push(
    ['Modul', 'Etiquetes', 'Intents', 'Errors', 'Precisio_%', 'Temps_mitja_s'].join(';')
  );
  for (const moduleId of moduleIds) {
    const logs = payloads.flatMap((p) => p.logs.filter((l) => l.moduleId === moduleId));
    const stats = summarizeAttempts(logs);
    const mean = meanDurationMs(gradableLogs(logs));
    const tags = [...new Set(logs.flatMap((l) => l.curriculumTags ?? []))].sort();
    lines.push(
      [
        csvCell(moduleId),
        csvCell(tags.join(' ')),
        String(stats.gradedAttempts),
        String(stats.gradedErrors),
        stats.gradedAttempts === 0 ? '—' : formatDecimal(stats.accuracyPct ?? 0, 1),
        mean === null ? '' : formatDecimal(mean / 1000, 1),
      ].join(';')
    );
  }

  lines.push('');
  lines.push(
    (includeNia
      ? ['Codi', 'NIA', 'Curs', 'Etiquetes', 'Intents', 'Errors', 'Reintents', 'Reflexio', 'Temps_mitja_s']
      : ['Codi', 'Curs', 'Etiquetes', 'Intents', 'Errors', 'Reintents', 'Reflexio', 'Temps_mitja_s']
    ).join(';')
  );
  for (const p of payloads) {
    const stats = summarizeAttempts(p.logs);
    const mean = meanDurationMs(gradableLogs(p.logs));
    const tags = [...new Set(p.logs.flatMap((l) => l.curriculumTags ?? []))].sort();
    const cells = [
      csvCell(p.studentId),
      ...(includeNia ? [csvCell(niaByAlias[p.studentId.trim().toUpperCase()] ?? '—')] : []),
      csvCell(p.course ?? ''),
      csvCell(tags.join(' ')),
      String(stats.gradedAttempts),
      String(stats.gradedErrors),
      String(stats.retries),
      csvCell((p.reflection ?? '').replace(/\s+/g, ' ')),
      mean === null ? '' : formatDecimal(mean / 1000, 1),
    ];
    lines.push(cells.join(';'));
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export type CsvParseResult = { ok: true; payloads: ExportPayloadV1[] } | { ok: false; errors: string[] };

/**
 * Parser CSV RFC-4180 quote-aware: respecta el delimitador (`;` per defecte)
 * i els salts de línia dins de cometes dobles, i desescapa `""` → `"`.
 */
export function parseCsvRows(text: string, delimiter = ';'): string[][] {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\r') {
      if (src[i + 1] !== '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      }
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/**
 * Lector de CSV d'accions (exportació per files d'una activitat).
 * Capçalera esperada: `studentId;moduleId;action;timestamp;durationMs;isError;details`
 * (opcionals: `eventType;isRetry;caseId;curriculumTags;origin`). Els camps
 * poden anar entre cometes dobles amb `;`, `,` i salts de línia.
 */
export function parseCsvLogs(text: string): CsvParseResult {
  const rows = parseCsvRows(text, ';');
  if (rows.length === 0) {
    return { ok: false, errors: ['El CSV és buit.'] };
  }

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = {
    studentId: header.indexOf('studentid'),
    moduleId: header.indexOf('moduleid'),
    action: header.indexOf('action'),
    timestamp: header.indexOf('timestamp'),
    durationMs: header.indexOf('durationms'),
    isError: header.indexOf('iserror'),
    details: header.indexOf('details'),
    eventType: header.indexOf('eventtype'),
    isRetry: header.indexOf('isretry'),
    caseId: header.indexOf('caseid'),
    curriculumTags: header.indexOf('curriculumtags'),
    origin: header.indexOf('origin'),
  };
  if (idx.studentId < 0 || idx.moduleId < 0 || idx.action < 0 || idx.timestamp < 0) {
    return {
      ok: false,
      errors: [
        'Capçalera CSV no reconeguda: cal studentId;moduleId;action;timestamp (opcionals: durationMs;isError;details).',
      ],
    };
  }

  const byStudent = new Map<string, ActionLog[]>();
  const errors: string[] = [];

  rows.slice(1).forEach((cols, i) => {
    const pick = (n: number): string => (n >= 0 ? (cols[n] ?? '').trim() : '');
    const raw: Record<string, unknown> = {
      studentId: pick(idx.studentId),
      moduleId: pick(idx.moduleId),
      action: pick(idx.action),
      timestamp: pick(idx.timestamp),
    };
    const duration = pick(idx.durationMs);
    if (duration !== '') raw.durationMs = Number(duration.replace(',', '.'));
    const isError = pick(idx.isError).toLowerCase();
    if (isError === 'true' || isError === '1' || isError === 'si' || isError === 'sí') {
      raw.isError = true;
    } else if (isError === 'false' || isError === '0' || isError === 'no') {
      raw.isError = false;
    }
    const details = pick(idx.details);
    if (details !== '') raw.details = details;
    const eventType = pick(idx.eventType).toLowerCase();
    if (eventType === 'graded_attempt' || eventType === 'system_event') {
      raw.eventType = eventType;
    }
    const isRetry = pick(idx.isRetry).toLowerCase();
    if (isRetry === 'true' || isRetry === '1' || isRetry === 'si' || isRetry === 'sí') {
      raw.isRetry = true;
    } else if (isRetry === 'false' || isRetry === '0' || isRetry === 'no') {
      raw.isRetry = false;
    }
    const caseId = pick(idx.caseId);
    if (caseId !== '') raw.caseId = caseId;
    const tags = pick(idx.curriculumTags);
    if (tags !== '') {
      raw.curriculumTags = tags
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
    }
    const origin = pick(idx.origin);
    if (origin !== '') raw.origin = origin;

    const parsed = ActionLogSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Fila ${i + 2}: ${parsed.error.issues.map(issueToText).join(' · ')}`);
      return;
    }
    const key = parsed.data.studentId.trim().toUpperCase();
    const list = byStudent.get(key) ?? [];
    list.push(parsed.data);
    byStudent.set(key, list);
  });

  if (errors.length > 0) return { ok: false, errors };

  const payloads: ExportPayloadV1[] = [];
  for (const logs of byStudent.values()) {
    // `exportedAt` determinista: el timestamp més recent dels logs del CSV
    // (mai `new Date()`: el mateix CSV ha de produir sempre el mateix payload).
    const exportedAt = logs.reduce((latest, l) => {
      const a = Date.parse(l.timestamp);
      const b = Date.parse(latest);
      return Number.isNaN(b) || (!Number.isNaN(a) && a > b) ? l.timestamp : latest;
    }, logs[0].timestamp);
    const res = parseExportPayload({
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
      studentId: logs[0].studentId,
      anonymized: true,
      logs: dedupeLogs(logs),
    });
    if (res.ok) payloads.push(res.payload);
    else errors.push(...res.errors);
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, payloads };
}
