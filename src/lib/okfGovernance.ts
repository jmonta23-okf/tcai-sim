/**
 * okfGovernance.ts — governança OKF v0.3 (trust / freshness) dels casos.
 *
 * Cada Trap Case i cada cas d'«Audita la IA» porta una procedència
 * estructurada (`OkfProvenance`). Regla d'honestedat OKF v0.3:
 *   · Només `verified.by` amb prefix `human:` compta com a revisió docent.
 *   · Mentre la revisió sigui automàtica, el valor és `process:kai-audit`
 *     (mai no s'etiqueta com a humana).
 *   · `staleAfter` (ISO YYYY-MM-DD) marca la caducitat per curs.
 */

import type { OfficialReference } from '../config/simulatorConfig';

export type TrustStatus = 'human-reviewed' | 'machine-confirmed' | 'stale' | 'unverified';

export interface OkfProvenance {
  generated: { by: string; at: string };
  verified?: { by: string; at: string; scope: string };
  /** Data ISO YYYY-MM-DD a partir de la qual la verificació caduca. */
  staleAfter: string;
  sources: OfficialReference[];
}

export const OKF_VERSION = '0.3';
/** Verificació automàtica de la sprint (mai no és revisió docent). */
export const AUDIT_VERIFIED_BY = 'process:kai-audit';
/** Procedència d'un cas importat pel docent: pendent de revisió humana. */
export const IMPORT_PENDING_BY = 'process:teacher-import-pending';
/** Data de caducitat per al curs 2026-2027. */
export const STALE_AFTER_COURSE_2026_27 = '2027-06-30';
/** Data de generació/auditoria de la sprint 1.1.0. */
export const AUDIT_DATE = '2026-12-28';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Cert si el text és una data ISO real (YYYY-MM-DD). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(t)) return false;
  return new Date(t).toISOString().slice(0, 10) === value;
}

/**
 * Estat de confiança d'una procedència en una data donada.
 *
 * Ordre de decisió:
 *   1. Sense `verified` → 'unverified'.
 *   2. `todayIso > staleAfter` → 'stale'.
 *   3. `verified.by` amb prefix `human:` → 'human-reviewed'.
 *   4. Qualsevol altre `verified.by` → 'machine-confirmed'.
 */
export function trustStatus(provenance: OkfProvenance, todayIso: string): TrustStatus {
  if (!provenance.verified) return 'unverified';
  if (todayIso > provenance.staleAfter) return 'stale';
  return provenance.verified.by.startsWith('human:') ? 'human-reviewed' : 'machine-confirmed';
}

export const TRUST_LABELS: Record<TrustStatus, string> = {
  'human-reviewed': '✓ Validat docent',
  'machine-confirmed': '⚙ Revisió automàtica',
  stale: '⏳ Caducat — cal revisió',
  unverified: '⏳ Pendent revisió',
};

/** Retorna la llista de camps invàlids d'una procedència (buit = correcta). */
export function validateProvenance(provenance: OkfProvenance): string[] {
  const errors: string[] = [];
  if (!provenance.generated.by) errors.push('generated.by');
  if (!isIsoDate(provenance.generated.at)) errors.push('generated.at');
  if (!isIsoDate(provenance.staleAfter)) errors.push('staleAfter');
  if (provenance.verified) {
    if (!provenance.verified.by) errors.push('verified.by');
    if (!isIsoDate(provenance.verified.at)) errors.push('verified.at');
    if (!provenance.verified.scope) errors.push('verified.scope');
  }
  if (provenance.sources.length === 0) errors.push('sources');
  for (const ref of provenance.sources) {
    if (!ref.url.startsWith('https://')) errors.push(`sources:${ref.id}`);
  }
  return errors;
}

/** Procedència d'un cas auditat automàticament (process:kai-audit). */
export function auditProvenance(sources: readonly OfficialReference[]): OkfProvenance {
  return {
    generated: { by: 'process:kai-sprint-1.1', at: AUDIT_DATE },
    verified: {
      by: AUDIT_VERIFIED_BY,
      at: AUDIT_DATE,
      scope: 'contrast amb fonts oficials (DOGC, BOE, OMS, ERC, LOPS)',
    },
    staleAfter: STALE_AFTER_COURSE_2026_27,
    sources: [...sources],
  };
}

/**
 * Procedència forçada per a casos importats pel docent: SEMPRE
 * `process:teacher-import-pending` (encara que el JSON intenti dir `human:`).
 */
export function importPendingProvenance(
  sources: readonly OfficialReference[],
  importDate: string
): OkfProvenance {
  const at = isIsoDate(importDate) ? importDate : AUDIT_DATE;
  return {
    generated: { by: 'process:teacher-import', at },
    verified: {
      by: IMPORT_PENDING_BY,
      at,
      scope: 'import local del docent: pendent de revisió humana abans d’usar-se a examen',
    },
    staleAfter: STALE_AFTER_COURSE_2026_27,
    sources: [...sources],
  };
}
