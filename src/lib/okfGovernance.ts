/**
 * okfGovernance.ts — governança OKF v0.3 (trust / freshness) de TCAI-SIM.
 *
 * Cada cas o referència porta una procedència estructurada (`OkfProvenance`):
 *   · Només `verified.by` amb prefix `human:` compta com a revisió docent local.
 *   · Les revisions declarades dins un paquet extern (`declared:human:…`) es
 *     mostren com a 'declared-in-pack' («📄 Revisió declarada al fitxer»).
 *   · La verificació automàtica es marca amb `process:…` (mai revisió humana).
 *   · `staleAfter` (ISO YYYY-MM-DD) es calcula amb `courseEndIso()` segons el curs.
 */

import type { OfficialReference } from '../config/simulatorConfig';

export type TrustStatus =
  | 'human-reviewed'
  | 'declared-in-pack'
  | 'machine-confirmed'
  | 'stale'
  | 'unverified';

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
/** Data de caducitat històrica del curs 2026-2027 (es conserva per compatibilitat). */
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

/** Cert si el text és una data o un instant ISO vàlid, sense rollover de dates impossibles. */
export function isValidIsoTimestamp(value: string): boolean {
  if (isIsoDate(value)) return true;
  const m =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(
      value
    );
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = m[6] ? Number(m[6]) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

/**
 * Fi del curs acadèmic corresponent a una data ISO: si el mes és ≥ 7 (juliol o
 * posterior) el curs acaba el 30 de juny de l'any següent; si és ≤ 6, el 30 de
 * juny del mateix any. Així cap cas nou no neix caducat.
 */
export function courseEndIso(isoDate: string): string {
  const date = isIsoDate(isoDate) ? isoDate : AUDIT_DATE;
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return month >= 7 ? `${year + 1}-06-30` : `${year}-06-30`;
}

/**
 * Estat de confiança d'una procedència en una data donada.
 *
 * Ordre de decisió:
 *   1. Sense `verified` → 'unverified'.
 *   2. `todayIso > staleAfter` → 'stale'.
 *   3. `verified.by` amb prefix `human:` → 'human-reviewed' (només local).
 *   3b. `verified.by` amb prefix `declared:` → 'declared-in-pack'.
 *   4. Qualsevol altre `verified.by` → 'machine-confirmed'.
 */
export function trustStatus(provenance: OkfProvenance, todayIso: string): TrustStatus {
  if (!provenance.verified) return 'unverified';
  if (todayIso > provenance.staleAfter) return 'stale';
  if (provenance.verified.by.startsWith('declared:')) return 'declared-in-pack';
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
  'declared-in-pack': '📄 Revisió declarada al fitxer',
  'machine-confirmed': '⚙ Comprovació automàtica',
  stale: '⏳ Caducat — cal revisió docent',
  unverified: '⏳ Pendent de revisió docent',
};

/** Prefixos d'actor admesos en una procedència: `human:`, `process:` o `declared:`. */
const ACTOR_PATTERN = /^(human|process|declared):[a-z0-9._-]+(?::[a-z0-9._-]+)*$/i;

/**
 * Retorna la llista de camps invàlids d'una procedència (buit = correcta).
 * Comprova presència, format ISO de les dates, ordre (`staleAfter` no pot ser
 * anterior a `generated.at`), prefix d'actor vàlid i fonts amb URL https.
 */
export function validateProvenance(provenance: OkfProvenance): string[] {
  const errors: string[] = [];
  if (!provenance.generated.by) errors.push('generated.by');
  else if (!ACTOR_PATTERN.test(provenance.generated.by)) errors.push('generated.by:format');
  if (!isIsoDate(provenance.generated.at)) errors.push('generated.at');
  if (!isIsoDate(provenance.staleAfter)) errors.push('staleAfter');
  if (isIsoDate(provenance.generated.at) && isIsoDate(provenance.staleAfter)) {
    if (provenance.staleAfter < provenance.generated.at) {
      errors.push('staleAfter:before-generated');
    }
  }
  if (provenance.verified) {
    if (!provenance.verified.by) errors.push('verified.by');
    else if (!ACTOR_PATTERN.test(provenance.verified.by)) errors.push('verified.by:format');
    if (!isValidIsoTimestamp(provenance.verified.at)) errors.push('verified.at');
    if (!provenance.verified.scope) errors.push('verified.scope');
  }
  if (provenance.sources.length === 0) errors.push('sources');
  const seen = new Set<string>();
  for (const ref of provenance.sources) {
    if (seen.has(ref.id)) errors.push(`sources:${ref.id}:duplicate`);
    seen.add(ref.id);
    if (ref.url && !ref.url.startsWith('https://')) errors.push(`sources:${ref.id}`);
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
      scope: 'contrast amb fonts oficials i revisió automàtica inicial',
    },
    staleAfter: courseEndIso(AUDIT_DATE),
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
    staleAfter: courseEndIso(at),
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
    staleAfter: courseEndIso(at),
    sources: [...sources],
  };
}
