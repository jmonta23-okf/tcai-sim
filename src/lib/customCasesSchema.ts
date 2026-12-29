/**
 * customCasesSchema.ts — importador local de casos (Trap Cases i «Audita la IA»).
 *
 * Els JSON importats pel docent es validen amb zod i es desen NOMÉS en local.
 * Regla OKF v0.3: la procedència es FORÇA a `process:teacher-import-pending`
 * (encara que el JSON intenti dir `human:`): cap cas importat no compta com a
 * revisat per una persona fins que el docent titular el revisi.
 */

import { z } from 'zod';
import { getReferences, simulatorConfig, type OfficialReference } from '../config/simulatorConfig';
import {
  AI_AUDIT_CASES,
  AI_ERROR_CATEGORIES,
  type AiAuditCase,
  type AiErrorCategory,
} from './aiAuditCases';
import {
  IMPORT_PENDING_BY,
  courseEndIso,
  importPendingProvenance,
  isValidIsoTimestamp,
  type OkfProvenance,
} from './okfGovernance';
import { TRAP_CASES, type TrapCase } from './trapCases';

const CATEGORY_IDS = AI_ERROR_CATEGORIES.map((c) => c.id) as [AiErrorCategory, ...AiErrorCategory[]];

const ReferenceIdsSchema = z.array(z.string().min(2).max(60)).min(1).max(6);

/** Font pròpia aportada pel docent dins d'un cas importat. */
const CustomSourceSchema = z.object({
  label: z.string().min(2).max(120),
  organism: z.string().min(2).max(120),
  citation: z.string().min(2).max(240),
  url: z
    .string()
    .max(300)
    .refine(
      (u) => {
        try {
          const parsed = new URL(u);
          return parsed.protocol === 'https:' && parsed.hostname.length > 0;
        } catch {
          return false;
        }
      },
      { message: 'La URL ha de ser https:// vàlida amb nom d’amfitrió' }
    )
    .optional(),
});

const CustomTrapCaseInputSchema = z
  .object({
  kind: z.literal('trap-case'),
  id: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/),
  title: z.string().min(5).max(140),
  credit: z.string().regex(/^C\d+$/),
  isRedLine: z.boolean().optional(),
  lvTag: z.string().min(1).max(12).optional(),
  scenario: z.string().min(20).max(900),
  options: z.tuple([
    z.string().min(1).max(400),
    z.string().min(1).max(400),
    z.string().min(1).max(400),
  ]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  explanation: z.string().min(20).max(900),
  referenceIds: ReferenceIdsSchema.optional(),
  sources: z.array(CustomSourceSchema).min(1).max(6).optional(),
  })
  .refine((c) => (c.referenceIds?.length ?? 0) + (c.sources?.length ?? 0) >= 1, {
    message: 'Cal almenys una referència (`referenceIds`) o una font pròpia (`sources`).',
  });

const CustomAiStatementSchema = z.object({
  text: z.string().min(5).max(500),
  isFalse: z.boolean(),
  critical: z.boolean().optional(),
  explanation: z.string().min(10).max(600),
});

const CustomAiAuditInputSchema = z
  .object({
    kind: z.literal('ai-audit'),
    id: z.string().min(3).max(60).regex(/^[a-z0-9-]+$/),
    title: z.string().min(5).max(140),
    credit: z.string().regex(/^C\d+$/),
    scenario: z.string().min(20).max(900),
    category: z.enum(CATEGORY_IDS),
    statements: z.array(CustomAiStatementSchema).length(4),
    explanation: z.string().min(20).max(900),
    referenceIds: ReferenceIdsSchema.optional(),
    sources: z.array(CustomSourceSchema).min(1).max(6).optional(),
  })
  .refine(
    (c) => {
      const falseCount = c.statements.filter((s) => s.isFalse).length;
      return falseCount >= 1 && falseCount <= 2;
    },
    { message: 'Cal que hi hagi 1 o 2 afirmacions falses entre les 4.' }
  )
  .refine((c) => (c.referenceIds?.length ?? 0) + (c.sources?.length ?? 0) >= 1, {
    message: 'Cal almenys una referència (`referenceIds`) o una font pròpia (`sources`).',
  });

export const CustomCasesFileSchema = z.object({
  okf_version: z.string().optional(),
  cases: z.array(z.unknown()).min(1).max(50),
});

export interface CustomCasesBundle {
  trapCases: TrapCase[];
  aiAuditCases: AiAuditCase[];
}

export type CustomCasesParseResult =
  | { ok: true; bundle: CustomCasesBundle }
  | { ok: false; errors: string[] };

const issueToText = (issue: { path: ReadonlyArray<PropertyKey>; message: string }): string => {
  const camp = issue.path.length > 0 ? issue.path.map(String).join('.') : '(arrel)';
  return `${camp}: ${issue.message}`;
};

function resolveReferences(
  ids: readonly string[] = [],
  sources: readonly { label: string; organism: string; citation: string; url?: string }[] = [],
  caseId = 'cas'
): {
  references: OfficialReference[];
  missing: string[];
} {
  const references = getReferences(ids);
  const missing = ids.filter((id) => !references.some((r) => r.id === id));
  const ownRefs: OfficialReference[] = sources.map((src, i) => ({
    id: `own-${caseId}-${i + 1}`,
    title: src.label,
    publisher: src.organism,
    year: '',
    ...(src.url ? { url: src.url } : {}),
    note: src.citation,
  }));
  return { references: [...references, ...ownRefs], missing };
}

function buildProvenance(references: readonly OfficialReference[], todayIso: string): OkfProvenance {
  // SEMPRE process:teacher-import-pending (encara que el JSON digui human:).
  return importPendingProvenance(references, todayIso);
}

export interface HumanReview {
  by: string;
  at: string;
}

const HUMAN_BY_PATTERN = /^human:[A-Za-z0-9._-]{1,40}$/;

/** Cert si una revisió té format vàlid: `human:<id>` i data/instant ISO real. */
export function isValidHumanReview(review: unknown): review is HumanReview {
  if (review === null || typeof review !== 'object') return false;
  const by = (review as Record<string, unknown>).by;
  const at = (review as Record<string, unknown>).at;
  return (
    typeof by === 'string' &&
    HUMAN_BY_PATTERN.test(by) &&
    typeof at === 'string' &&
    isValidIsoTimestamp(at)
  );
}

/**
 * Procedència d'un cas que viatja dins un `ClassroomPack` amb una revisió
 * humana declarada: es marca com a `declared:` (estat 'declared-in-pack',
 * «📄 Revisió declarada al fitxer»), NO com a `human:` local. Només el propi
 * docent, des del seu navegador, pot atorgar `human:` («✓ Validat docent»).
 */
function declaredProvenance(
  references: readonly OfficialReference[],
  review: HumanReview
): OkfProvenance {
  const at = review.at.slice(0, 10);
  return {
    generated: { by: IMPORT_PENDING_BY, at },
    verified: {
      by: `declared:${review.by}`,
      at,
      scope: 'revisió declarada al paquet d’aula (no verificada localment)',
    },
    staleAfter: courseEndIso(at),
    sources: [...references],
  };
}

function buildTrapCase(
  input: z.infer<typeof CustomTrapCaseInputSchema>,
  references: readonly OfficialReference[],
  todayIso: string,
  review: HumanReview | null = null
): TrapCase {
  return {
    id: input.id,
    title: input.title,
    credit: input.credit,
    isRedLine: input.isRedLine ?? false,
    ...(input.lvTag ? { lvTag: input.lvTag } : {}),
    scenario: input.scenario,
    options: input.options,
    correctIndex: input.correctIndex,
    explanation: input.explanation,
    references: [...references],
    provenance: review
      ? declaredProvenance(references, review)
      : buildProvenance(references, todayIso),
  };
}

function buildAiAuditCase(
  input: z.infer<typeof CustomAiAuditInputSchema>,
  references: readonly OfficialReference[],
  todayIso: string,
  review: HumanReview | null = null
): AiAuditCase {
  return {
    id: input.id,
    title: input.title,
    credit: input.credit,
    scenario: input.scenario,
    category: input.category,
    statements: input.statements.map((s, i) => ({
      id: `${input.id}-s${i + 1}`,
      text: s.text,
      isFalse: s.isFalse,
      ...(s.critical ? { critical: true } : {}),
      explanation: s.explanation,
    })),
    explanation: input.explanation,
    references: [...references],
    provenance: review
      ? declaredProvenance(references, review)
      : buildProvenance(references, todayIso),
  };
}

const BUILTIN_IDS = new Set<string>([
  ...TRAP_CASES.map((c) => c.id),
  ...AI_AUDIT_CASES.map((c) => c.id),
]);

/**
 * Valida un text JSON (fitxer o enganxat) amb un o més casos personalitzats.
 * Accepta `{ "cases": [ … ] }`, una llista `[ … ]` o un sol objecte de cas.
 */
export function parseCustomCasesJson(
  text: string,
  todayIso: string
): CustomCasesParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El text no és un JSON vàlid.'] };
  }

  const container =
    data !== null &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    'cases' in (data as Record<string, unknown>)
      ? data
      : { cases: Array.isArray(data) ? data : [data] };

  const parsed = CustomCasesFileSchema.safeParse(container);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map(issueToText) };
  }

  const errors: string[] = [];
  const trapCases: TrapCase[] = [];
  const aiAuditCases: AiAuditCase[] = [];
  const seen = new Set<string>();

  parsed.data.cases.forEach((raw, index) => {
    const kind =
      raw !== null && typeof raw === 'object'
        ? (raw as Record<string, unknown>).kind
        : undefined;
    const schema =
      kind === 'trap-case'
        ? CustomTrapCaseInputSchema
        : kind === 'ai-audit'
          ? CustomAiAuditInputSchema
          : null;
    if (!schema) {
      errors.push(`Cas ${index + 1}: el camp "kind" ha de ser "trap-case" o "ai-audit".`);
      return;
    }
    const validation = schema.safeParse(raw);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        errors.push(`Cas ${index + 1}: ${issueToText(issue)}`);
      }
      return;
    }
    const item = validation.data;
    if (BUILTIN_IDS.has(item.id)) {
      errors.push(`id «${item.id}»: ja existeix un cas del simulador amb aquest identificador.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`id «${item.id}»: repetit dins el mateix fitxer.`);
      return;
    }
    seen.add(item.id);

    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(
        `id «${item.id}»: referència desconeguda (${missing.join(', ')}). Consulta els ids vàlids al PAQUET_LLM_CASOS.md.`
      );
      return;
    }

    if (item.kind === 'trap-case') {
      trapCases.push(buildTrapCase(item, references, todayIso));
    } else {
      aiAuditCases.push(buildAiAuditCase(item, references, todayIso));
    }
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, bundle: { trapCases, aiAuditCases } };
}


// ─── Paquet d'aula (ClassroomPack v1) ─────────────────────────────────────────

export const ClassroomPackV1Schema = z.object({
  schemaVersion: z.literal(1),
  packId: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().min(3).max(140),
  createdAt: z.string().min(1).max(40),
  cycleLabel: z.string().min(2).max(120),
  cases: z.array(z.unknown()).min(1).max(100),
});

export interface ClassroomPackCase {
  kind: 'trap-case' | 'ai-audit';
  [key: string]: unknown;
  id: string;
  review?: HumanReview;
}

export interface ClassroomPackV1 {
  schemaVersion: 1;
  packId: string;
  title: string;
  createdAt: string;
  cycleLabel: string;
  cases: ClassroomPackCase[];
}

export interface BuildClassroomPackOptions {
  title: string;
  cycleLabel?: string;
  packId?: string;
  createdAt?: string;
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Converteix un cas (trap o ai) a la forma serialitzada del paquet. */
function toPackCase(c: TrapCase | AiAuditCase & { kind?: string }): ClassroomPackCase {
  const review =
    c.provenance.verified?.by.startsWith('human:') === true
      ? { by: c.provenance.verified.by, at: c.provenance.verified.at }
      : undefined;
  const configRefs = c.references.filter((r) => !r.id.startsWith('own-'));
  const ownSources = c.references
    .filter((r) => r.id.startsWith('own-'))
    .map((r) => ({
      label: r.title,
      organism: r.publisher,
      citation: r.note ?? r.title,
      ...(r.url ? { url: r.url } : {}),
    }));
  const referenceIds = configRefs.map((r) => r.id);

  if ('options' in c) {
    const trap = c as TrapCase;
    return {
      kind: 'trap-case',
      id: trap.id,
      title: trap.title,
      credit: trap.credit,
      ...(trap.isRedLine ? { isRedLine: true } : {}),
      ...(trap.lvTag ? { lvTag: trap.lvTag } : {}),
      scenario: trap.scenario,
      options: trap.options,
      correctIndex: trap.correctIndex,
      explanation: trap.explanation,
      ...(referenceIds.length > 0 ? { referenceIds } : {}),
      ...(ownSources.length > 0 ? { sources: ownSources } : {}),
      ...(review ? { review } : {}),
    };
  }

  const ai = c as AiAuditCase;
  return {
    kind: 'ai-audit',
    id: ai.id,
    title: ai.title,
    credit: ai.credit,
    scenario: ai.scenario,
    category: ai.category,
    statements: ai.statements.map((st) => ({
      text: st.text,
      isFalse: st.isFalse,
      ...(st.critical ? { critical: true } : {}),
      explanation: st.explanation,
    })),
    explanation: ai.explanation,
    ...(referenceIds.length > 0 ? { referenceIds } : {}),
    ...(ownSources.length > 0 ? { sources: ownSources } : {}),
    ...(review ? { review } : {}),
  };
}

/**
 * Construeix un paquet d'aula a partir dels casos del docent (Trap Cases i
 * «Audita la IA»). Només els casos amb revisió humana viatgen amb `review`.
 */
export function buildClassroomPack(
  bundle: CustomCasesBundle,
  options: BuildClassroomPackOptions
): ClassroomPackV1 {
  const createdAt = options.createdAt ?? new Date().toISOString();
  const packId =
    options.packId ??
    `pack-${slugify(options.title) || 'aula'}-${createdAt.slice(0, 10).replace(/[^0-9-]/g, '') || 'avui'}`;
  const cases: ClassroomPackCase[] = [
    ...bundle.trapCases.map((c) => toPackCase(c)),
    ...bundle.aiAuditCases.map((c) => toPackCase(c)),
  ];
  return {
    schemaVersion: 1,
    packId,
    title: options.title,
    createdAt,
    cycleLabel: options.cycleLabel ?? simulatorConfig.cycle,
    cases,
  };
}

export interface ParsedClassroomPack {
  packId: string;
  title: string;
  cycleLabel: string;
  createdAt: string;
  trapCases: TrapCase[];
  aiAuditCases: AiAuditCase[];
  reviewedCount: number;
  pendingCount: number;
  warnings: string[];
}

export type ClassroomPackParseResult =
  | { ok: true; pack: ParsedClassroomPack }
  | { ok: false; errors: string[] };

type ReviewReading = { kind: 'none' } | { kind: 'valid'; review: HumanReview } | { kind: 'invalid' };

function readReview(raw: Record<string, unknown>): ReviewReading {
  const candidates: unknown[] = [];
  if (raw.review !== undefined) candidates.push(raw.review);
  const prov = raw.provenance;
  if (prov !== null && typeof prov === 'object') {
    const verified = (prov as Record<string, unknown>).verified;
    if (verified !== undefined) candidates.push(verified);
  }
  let invalid = false;
  for (const candidate of candidates) {
    if (candidate === null || typeof candidate !== 'object') {
      invalid = true;
      continue;
    }
    const by = (candidate as Record<string, unknown>).by;
    if (typeof by === 'string' && by.startsWith('human:')) {
      if (isValidHumanReview(candidate)) return { kind: 'valid', review: candidate };
      invalid = true;
    }
  }
  return invalid ? { kind: 'invalid' } : { kind: 'none' };
}

/**
 * Valida un paquet d'aula (JSON) amb zod. Preserva les revisions `human:<id>`
 * vàlides i degrada a pendent qualsevol signatura amb format invàlid, amb avís.
 */
export function parseClassroomPackJson(
  text: string,
  todayIso: string
): ClassroomPackParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El text no és un JSON vàlid.'] };
  }

  const schemaRes = ClassroomPackV1Schema.safeParse(data);
  if (!schemaRes.success) {
    return { ok: false, errors: schemaRes.error.issues.map(issueToText) };
  }
  const header = schemaRes.data;

  const errors: string[] = [];
  const warnings: string[] = [];
  const trapCases: TrapCase[] = [];
  const aiAuditCases: AiAuditCase[] = [];
  const seen = new Set<string>();
  let reviewedCount = 0;
  let pendingCount = 0;

  header.cases.forEach((raw, index) => {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
      errors.push(`Cas ${index + 1}: no és un objecte vàlid.`);
      return;
    }
    const record = raw as Record<string, unknown>;
    const kind = record.kind;
    const schema =
      kind === 'trap-case'
        ? CustomTrapCaseInputSchema
        : kind === 'ai-audit'
          ? CustomAiAuditInputSchema
          : null;
    if (!schema) {
      errors.push(`Cas ${index + 1}: el camp "kind" ha de ser "trap-case" o "ai-audit".`);
      return;
    }
    const validation = schema.safeParse(raw);
    if (!validation.success) {
      for (const issue of validation.error.issues) {
        errors.push(`Cas ${index + 1}: ${issueToText(issue)}`);
      }
      return;
    }
    const item = validation.data;
    if (BUILTIN_IDS.has(item.id)) {
      errors.push(`id «${item.id}»: ja existeix un cas del simulador amb aquest identificador.`);
      return;
    }
    if (seen.has(item.id)) {
      errors.push(`id «${item.id}»: repetit dins el mateix paquet.`);
      return;
    }
    seen.add(item.id);

    const { references, missing } = resolveReferences(
      item.referenceIds ?? [],
      item.sources ?? [],
      item.id
    );
    if (missing.length > 0) {
      errors.push(`id «${item.id}»: referència desconeguda (${missing.join(', ')}).`);
      return;
    }

    const reviewReading = readReview(record);
    if (reviewReading.kind === 'invalid') {
      warnings.push(
        `Cas «${item.id}»: la signatura de revisió no és vàlida; queda pendent de revisió docent.`
      );
    }
    const review = reviewReading.kind === 'valid' ? reviewReading.review : null;
    if (review) reviewedCount += 1;
    else pendingCount += 1;

    if (item.kind === 'trap-case') {
      trapCases.push(buildTrapCase(item, references, todayIso, review));
    } else {
      aiAuditCases.push(buildAiAuditCase(item, references, todayIso, review));
    }
  });

  if (errors.length > 0) return { ok: false, errors };
  if (pendingCount > 0) {
    warnings.push(
      `El paquet inclou ${pendingCount === 1 ? '1 cas pendent' : `${pendingCount} casos pendents`} de revisió docent: es mostraran com a pendents fins que el docent els validi.`
    );
  }
  return {
    ok: true,
    pack: {
      packId: header.packId,
      title: header.title,
      cycleLabel: header.cycleLabel,
      createdAt: header.createdAt,
      trapCases,
      aiAuditCases,
      reviewedCount,
      pendingCount,
      warnings,
    },
  };
}


// ─── Esquemes dels casos JA PARSES desats a localStorage ──────────────────────

const StoredReferenceSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(400),
  publisher: z.string().max(200),
  year: z.string().max(20),
  url: z.string().max(300).optional(),
  note: z.string().max(600).optional(),
});

const StoredProvenanceSchema = z.object({
  generated: z.object({ by: z.string().min(1).max(120), at: z.string().min(1).max(40) }),
  verified: z
    .object({
      by: z.string().min(1).max(160),
      at: z.string().min(1).max(40),
      scope: z.string().min(1).max(300),
    })
    .optional(),
  staleAfter: z.string().min(1).max(40),
  sources: z.array(StoredReferenceSchema),
});

const StoredStatementSchema = z.object({
  id: z.string().min(1).max(100),
  text: z.string().min(5).max(500),
  isFalse: z.boolean(),
  critical: z.boolean().optional(),
  explanation: z.string().min(10).max(600),
});

/** Valida un `TrapCase` ja construït llegit de `localStorage`. */
export const StoredTrapCaseSchema = z.object({
  id: z.string().min(3).max(60),
  title: z.string().min(1).max(200),
  credit: z.string().min(1).max(20),
  isRedLine: z.boolean().optional(),
  lvTag: z.string().max(20).optional(),
  scenario: z.string().min(10).max(900),
  options: z.tuple([z.string().max(400), z.string().max(400), z.string().max(400)]),
  correctIndex: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  explanation: z.string().min(10).max(900),
  references: z.array(StoredReferenceSchema),
  provenance: StoredProvenanceSchema,
});

/** Valida un `AiAuditCase` ja construït llegit de `localStorage`. */
export const StoredAiAuditCaseSchema = z.object({
  id: z.string().min(3).max(60),
  title: z.string().min(1).max(200),
  credit: z.string().min(1).max(20),
  scenario: z.string().min(10).max(900),
  category: z.enum(CATEGORY_IDS),
  statements: z.array(StoredStatementSchema).length(4),
  explanation: z.string().min(10).max(900),
  references: z.array(StoredReferenceSchema),
  provenance: StoredProvenanceSchema,
});

function toReferences(
  refs: z.infer<typeof StoredReferenceSchema>[]
): OfficialReference[] {
  return refs.map((r) => ({
    id: r.id,
    title: r.title,
    publisher: r.publisher,
    year: r.year,
    ...(r.url ? { url: r.url } : {}),
    ...(r.note ? { note: r.note } : {}),
  }));
}

function toProvenance(data: z.infer<typeof StoredProvenanceSchema>): OkfProvenance {
  return {
    generated: data.generated,
    ...(data.verified ? { verified: data.verified } : {}),
    staleAfter: data.staleAfter,
    sources: toReferences(data.sources),
  };
}

/** Converteix un cas de trap validat per zod al tipus intern `TrapCase`. */
export function toTrapCase(data: z.infer<typeof StoredTrapCaseSchema>): TrapCase {
  return {
    id: data.id,
    title: data.title,
    credit: data.credit,
    isRedLine: data.isRedLine ?? false,
    ...(data.lvTag ? { lvTag: data.lvTag } : {}),
    scenario: data.scenario,
    options: data.options,
    correctIndex: data.correctIndex,
    explanation: data.explanation,
    references: toReferences(data.references),
    provenance: toProvenance(data.provenance),
  };
}

/** Converteix un cas d'auditoria validat per zod al tipus intern `AiAuditCase`. */
export function toAiAuditCase(data: z.infer<typeof StoredAiAuditCaseSchema>): AiAuditCase {
  return {
    id: data.id,
    title: data.title,
    credit: data.credit,
    scenario: data.scenario,
    category: data.category,
    statements: data.statements.map((st) => ({
      id: st.id,
      text: st.text,
      isFalse: st.isFalse,
      ...(st.critical ? { critical: true } : {}),
      explanation: st.explanation,
    })),
    explanation: data.explanation,
    references: toReferences(data.references),
    provenance: toProvenance(data.provenance),
  };
}
