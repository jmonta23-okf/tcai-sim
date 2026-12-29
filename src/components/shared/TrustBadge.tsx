/**
 * TrustBadge.tsx — xip discret d'estat de confiança OKF v0.3.
 * Mostra l'estat real del cas i la data de caducitat (`staleAfter`).
 */

import type { FC } from 'react';
import { trustStatus, TRUST_LABELS, type OkfProvenance } from '../../lib/okfGovernance';

interface TrustBadgeProps {
  provenance: OkfProvenance;
  /** Data d'avui en ISO YYYY-MM-DD (es passa des de fora per mantenir el component pur). */
  todayIso: string;
  className?: string;
}

const STYLES: Record<string, string> = {
  'human-reviewed': 'border-emerald-300 bg-emerald-50 text-emerald-800',
  'declared-in-pack': 'border-sky-300 bg-sky-50 text-sky-800',
  'machine-confirmed': 'border-slate-300 bg-slate-100 text-slate-600',
  stale: 'border-amber-300 bg-amber-50 text-amber-800',
  unverified: 'border-amber-300 bg-amber-50 text-amber-800',
};

export const TrustBadge: FC<TrustBadgeProps> = ({ provenance, todayIso, className = '' }) => {
  const status = trustStatus(provenance, todayIso);
  const verifiedBy = provenance.verified?.by ?? 'sense verificació';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${
        STYLES[status] ?? STYLES['machine-confirmed']
      } ${className}`}
      title={`Revisió docent: ${verifiedBy} · data límit de revisió: ${provenance.staleAfter}`}
    >
      {TRUST_LABELS[status]}
      <span className="font-normal">· {provenance.staleAfter}</span>
    </span>
  );
};

export default TrustBadge;
