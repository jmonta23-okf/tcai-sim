import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import type { UserRole } from '../../store/useAuthStore';
import { useAuthStore } from '../../store/useAuthStore';

interface RequireRoleProps {
  /** Rols que poden veure el contingut. */
  allowed: UserRole[];
  children: ReactNode;
  /** missatge del motiu (es mostra a la targeta de denegació). */
  reason?: string;
  /** acció opcional per tornar a la vista inicial. */
  onGoHome?: () => void;
}

/**
 * Guarda de vista real: si el rol actiu no és a `allowed`, mostra una targeta
 * explicativa amb el botó per canviar de rol.
 */
export default function RequireRole({ allowed, children, reason, onGoHome }: RequireRoleProps) {
  const role = useAuthStore((s) => s.role);
  const openProfileModal = useAuthStore((s) => s.openProfileModal);

  if (allowed.includes(role)) return <>{children}</>;

  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <Lock size={22} />
        </span>
        <h1 className="mt-4 text-lg font-bold text-slate-900">Vista restringida per rol</h1>
        <p className="mt-2 text-sm text-slate-600">
          {reason ??
            'Aquesta vista no està disponible amb el rol actiu. Canvia de perfil per accedir-hi.'}
        </p>
        <p className="mt-1 text-xs text-slate-600">Rol actual: {role}</p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {onGoHome && (
            <button
              type="button"
              onClick={onGoHome}
              className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tornar a l’inici
            </button>
          )}
          <button
            type="button"
            onClick={openProfileModal}
            className="flex-1 rounded-md bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Canviar de perfil
          </button>
        </div>
      </div>
    </div>
  );
}
