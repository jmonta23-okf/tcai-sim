/**
 * LicenseFooter.tsx — declaració visible de llicències i de transparència
 * OIA-07 (sense IA en temps d'execució), OIA-04 (zero inferència emocional)
 * i OIA-05 (zero qualificació automàtica per IA).
 */

import type { FC } from 'react';
import { Scale, ShieldCheck } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';

export const LicenseFooter: FC = () => (
  <footer className="mt-6 space-y-2 border-t border-slate-200 pt-3 text-[11px] leading-relaxed text-slate-400">
    <p>
      <strong className="text-slate-500">{simulatorConfig.name}</strong> v{simulatorConfig.version} ·{' '}
      {simulatorConfig.cycle} · Node OKF{' '}
      <span className="font-mono">{simulatorConfig.okfNodeId}</span>
    </p>
    <p className="flex items-start gap-1.5">
      <Scale size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        Codi sota <strong>GNU GPL v3.0</strong> · continguts sota <strong>CC BY-SA 4.0</strong> ·
        terminologia LOGSE (Decret 203/1997) · vegeu <code>NOTICE.md</code>.
      </span>
    </p>
    <p className="flex items-start gap-1.5">
      <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong>OIA-07</strong> — Aquesta aplicació no incorpora cap sistema d’IA en temps
        d’execució. <strong>OIA-04</strong> — No fa inferència emocional de l’alumnat.{' '}
        <strong>OIA-05</strong> — No qualifica automàticament per IA: la valoració és competència
        del docent.
      </span>
    </p>
    <p className="flex items-start gap-1.5">
      <ShieldCheck size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong>MIAE v2.1</strong> — Desenvolupament: <strong>Nivell 4</strong> (cocreació
        humà-IA) · Ús d’alumnat: <strong>Nivell 0</strong> (sense IA). Governança OKF v0.3:
        trust/freshness a cada cas (vegeu <code>NOTICE.md</code>).
      </span>
    </p>
  </footer>
);

export default LicenseFooter;
