/**
 * okfGovernance.ts — governança OKF v0.3 (trust / freshness).
 *
 * Cada cas o referència d'exemple porta una procedència estructurada
 * (`OkfProvenance`). Regla d'honestedat OKF v0.3:
 *   · Només `verified.by` amb prefix `human:` compta com a revisió docent.
 *   · La verificació automàtica es marca amb `process:...`
 *     (a la plantilla: `process:template-init`).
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
/** Verificació automàtica de l'auditoria de continguts (mai no és revisió docent). */
export const AUDIT_VERIFIED_BY = 'process:kai-audit';
/** Procedència d'un cas importat pel docent: pendent de revisió humana. */
export const IMPORT_PENDING_BY = 'process:teacher-import-pending';
/** Data de caducitat per defecte (curs 2026-2027). */
export const STALE_AFTER_COURSE_2026_27 = '2027-06-30';
/** Data de generació/auditoria dels continguts. */
export const AUDIT_DATE = '2026-12-28';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Cert si el text és una data ISO real (YYYY-MM-DD). */
export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const t = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(t)) return false;
  return new Date(t).toISOString().slice(0, 10) === value;
}

/** Cert si el text és una data o un instant ISO vàlid (YYYY-MM-DD o YYYY-MM-DDTHH:MM…). */
export function isValidIsoTimestamp(value: string): boolean {
  if (isIsoDate(value)) return true;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return false;
  return !Number.isNaN(Date.parse(value));
}

/**
 * Estat de confiança d'una procedència en una data donada.
 *
 * Ordre de decisió:
 *   1. Sense `verified` → 'unverified'.
 *   2. `todayIso > staleAfter` → 'stale'.
 *   3. `verified.by` amb prefix `human:` → 'human-reviewed'.
 *   4. Qualsevol altre `verified.by` → 'machine-confirmed'.
 *
 * `machine-confirmed` NOMÉS s'ha de fer servir quan hi ha hagut una
 * comprovació determinista real (p. ex. un contrast automàtic verificat).
 * Si no hi ha hagut cap comprovació, la procedència ha de quedar sense
 * `verified` i es mostra com a pendent de revisió docent.
 */
export function trustStatus(provenance: OkfProvenance, todayIso: string): TrustStatus {
  if (!provenance.verified) return 'unverified';
  if (todayIso > provenance.staleAfter) return 'stale';
  return provenance.verified.by.startsWith('human:') ? 'human-reviewed' : 'machine-confirmed';
}

/** Cert si la procedència té una revisió humana vàlida (prefix `human:`). */
export function isHumanReviewed(provenance: OkfProvenance): boolean {
  return typeof provenance.verified?.by === 'string' && provenance.verified.by.startsWith('human:');
}

/** Cert si la procedència té una comprovació automàtica determinista. */
export function isMachineConfirmed(provenance: OkfProvenance): boolean {
  return (
    typeof provenance.verified?.by === 'string' &&
    provenance.verified.by.startsWith('process:') &&
    provenance.verified.by !== IMPORT_PENDING_BY
  );
}

export const TRUST_LABELS: Record<TrustStatus, string> = {
  'human-reviewed': '✓ Validat docent',
  'machine-confirmed': '⚙ Comprovació automàtica',
  stale: '⏳ Caducat — cal revisió docent',
  unverified: '⏳ Pendent de revisió docent',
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

/**
 * Procedència automàtica d'un cas o referència auditada.
 * Per defecte `process:kai-audit`; mai no és una revisió humana.
 */
export function auditProvenance(
  sources: readonly OfficialReference[],
  verifiedBy: string = AUDIT_VERIFIED_BY
): OkfProvenance {
  return {
    generated: { by: AUDIT_VERIFIED_BY, at: AUDIT_DATE },
    verified: {
      by: verifiedBy,
      at: AUDIT_DATE,
      scope: 'contrast amb fonts oficials i revisió automàtica de continguts',
    },
    staleAfter: STALE_AFTER_COURSE_2026_27,
    sources: [...sources],
  };
}

/**
 * Procedència d'un cas importat pel docent: només `generated`, SENSE
 * `verified` (encara que el JSON intenti dir `human:`). Per tant
 * `trustStatus()` retorna 'unverified' → «⏳ Pendent de revisió docent».
 */
export function importPendingProvenance(
  sources: readonly OfficialReference[],
  importDate: string
): OkfProvenance {
  const at = isIsoDate(importDate) ? importDate : AUDIT_DATE;
  return {
    generated: { by: IMPORT_PENDING_BY, at },
    staleAfter: STALE_AFTER_COURSE_2026_27,
    sources: [...sources],
  };
}

/**
 * Procedència sense cap verificació (només `generated`): es mostra com a
 * 'unverified' fins que una persona la revisi.
 */
export function unverifiedProvenance(
  sources: readonly OfficialReference[],
  generatedAt: string = AUDIT_DATE
): OkfProvenance {
  const at = isIsoDate(generatedAt) ? generatedAt : AUDIT_DATE;
  return {
    generated: { by: 'process:content-init', at },
    staleAfter: STALE_AFTER_COURSE_2026_27,
    sources: [...sources],
  };
}
