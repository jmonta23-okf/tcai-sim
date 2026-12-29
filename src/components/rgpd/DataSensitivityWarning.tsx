import type { FC } from 'react';
import { AlertTriangle } from 'lucide-react';

interface DataSensitivityWarningProps {
  /** Text addicional opcional (p. ex. al panell docent). */
  extra?: string;
  className?: string;
}

/** Avís permanent: les dades identificables de l'alumnat no surten del navegador. */
export const DataSensitivityWarning: FC<DataSensitivityWarningProps> = ({
  extra,
  className = '',
}) => (
  <div
    role="note"
    className={`flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 ${className}`}
  >
    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
    <div>
      <p className="font-bold">Dades sensibles de l’alumnat</p>
      <p className="mt-0.5 leading-relaxed">
        No pugis CSV ni JSON identificables a eines d’IA externes. Processa’ls sempre localment
        (aquest navegador) i comparteix només agregats pseudonimitzats (sense noms ni NIA).
      </p>
      {extra && <p className="mt-1 leading-relaxed">{extra}</p>}
    </div>
  </div>
);

export default DataSensitivityWarning;
