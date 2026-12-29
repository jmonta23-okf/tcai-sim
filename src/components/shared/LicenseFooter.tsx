/**
 * LicenseFooter.tsx — declaració visible de llicències i de transparència.
 *
 * Llenguatge clar per a l'alumnat: sense sigles internes visibles. El detall
 * normatiu (RIA, RGPD i governança de continguts) viu a NOTICE.md, docs/ i
 * al modal de documentació.
 */

import type { FC } from 'react';
import { Scale, ShieldCheck } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';

export const LicenseFooter: FC = () => (
  <footer className="mt-6 space-y-2 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600">
    <p>
      <strong className="text-slate-600">{simulatorConfig.name}</strong> v{simulatorConfig.version} ·{' '}
      {simulatorConfig.cycle} · terminologia LOGSE (Decret 203/1997: Crèdits, Objectius Terminals,
      Indicadors d’Assoliment i Línies Vermelles)
    </p>
    <p className="flex items-start gap-1.5">
      <Scale size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        Codi sota <strong>GNU GPL v3.0</strong> · continguts sota <strong>CC BY-SA 4.0</strong> · vegeu{' '}
        <code>NOTICE.md</code>.
      </span>
    </p>
    <p className="flex items-start gap-1.5">
      <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        Aquesta aplicació s’ha desenvolupat amb <strong>suport d’IA sota supervisió humana</strong>{' '}
        i <strong>no incorpora cap sistema d’IA en temps d’execució</strong>: no fa inferència
        emocional de l’alumnat ni qualifica automàticament; la valoració és competència del docent.
        El detall legal és a <code>NOTICE.md</code>.
      </span>
    </p>
  </footer>
);

export default LicenseFooter;
