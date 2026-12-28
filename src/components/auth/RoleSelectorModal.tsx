/**
 * RoleSelectorModal.tsx — selector inicial de rol i codi/àlies d'alumne.
 *
 * · L'alumne s'identifica amb un CODI o ÀLIES (A01, A02…), mai amb nom i
 *   cognoms ni DNI: el camp rebutja espais i documents identificatius.
 * · El rol docent demana un PIN que és un BLOQUEIG D'UX al navegador,
 *   no una mesura de seguretat criptogràfica.
 */

import { useState, type FormEvent, type ReactNode } from 'react';
import { GraduationCap, Presentation, X } from 'lucide-react';
import { simulatorConfig, type SimulatorRole } from '../../config/simulatorConfig';
import { getTeacherPin } from '../../lib/teacherSession';
import { useAuthStore } from '../../store/useAuthStore';
import { useDialogA11y } from '../../hooks/useDialogA11y';
import { STUDENT_CODE_ERROR_TEXT, validateStudentCode } from '../../lib/studentCode';

const ROLE_OPTIONS: {
  id: SimulatorRole;
  label: string;
  hint: string;
  icon: ReactNode;
}[] = [
  {
    id: 'student',
    label: 'Alumne TCAI',
    hint: 'Les 6 estacions interactives',
    icon: <GraduationCap size={20} />,
  },
  {
    id: 'teacher',
    label: 'Docent',
    hint: 'Panell de control',
    icon: <Presentation size={20} />,
  },
];

export default function RoleSelectorModal() {
  const hasSelectedProfile = useAuthStore((s) => s.hasSelectedProfile);
  const selectProfile = useAuthStore((s) => s.selectProfile);
  const closeProfileModal = useAuthStore((s) => s.closeProfileModal);

  const [choice, setChoice] = useState<SimulatorRole | null>(null);
  const [studentId, setStudentId] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canClose = hasSelectedProfile;
  const dialogRef = useDialogA11y(true, () => {
    if (canClose) closeProfileModal();
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!choice) {
      setError('Tria un rol per continuar.');
      return;
    }
    if (choice === 'teacher') {
      if (pin.trim() !== getTeacherPin()) {
        setError('PIN incorrecte. Torna-ho a provar o demana’l al docent responsable.');
        return;
      }
      selectProfile({ role: 'teacher', studentId: 'docent', studentAlias: 'Docent' });
      return;
    }
    const codeError = validateStudentCode(studentId);
    if (codeError) {
      setError(STUDENT_CODE_ERROR_TEXT[codeError]);
      return;
    }
    const code = studentId.trim().toUpperCase();
    selectProfile({ role: choice, studentId: code, studentAlias: code });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-selector-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <h2 id="role-selector-title" className="text-lg font-bold text-slate-900">
              {hasSelectedProfile ? 'Canviar de perfil' : `Benvinguda a ${simulatorConfig.shortName}`}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Les dades es guarden només en aquest navegador. No s’envien a cap servidor.
            </p>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={closeProfileModal}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tancar el selector de perfil"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((opt) => {
              const active = choice === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setChoice(opt.id);
                    setError(null);
                  }}
                  aria-pressed={active}
                  className={`rounded-lg border-2 p-3 text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex items-center gap-2 text-sm font-semibold ${
                      active ? 'text-blue-800' : 'text-slate-800'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">{opt.hint}</span>
                </button>
              );
            })}
          </div>

          {choice === 'student' && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <label htmlFor="profile-code" className="block text-xs font-semibold text-slate-700">
                  Codi o àlies d’alumne
                </label>
                <input
                  id="profile-code"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="A01"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={20}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <strong>No escriguis el teu nom i cognoms ni el DNI.</strong> Fes servir el codi o
                àlies que t’hagi assignat el docent (p. ex. A01, A02…). Així les dades de l’aula
                queden pseudonimitzades.
              </p>
            </div>
          )}

          {choice === 'teacher' && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <label htmlFor="profile-pin" className="block text-xs font-semibold text-slate-700">
                  PIN docent
                </label>
                <input
                  id="profile-pin"
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••"
                  autoComplete="off"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <p className="text-xs text-slate-500">
                El PIN és un <strong>bloqueig d’UX en el client</strong>, no una seguretat
                criptogràfica: impedeix que l’alumnat entri al panell docent per accident. La
                sessió docent es tanca en tancar la pestanya.
              </p>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-400">
              Sense núvol · llicència GPL-3.0 / CC BY-SA 4.0
            </p>
            <button
              type="submit"
              className="rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              {hasSelectedProfile ? 'Canviar de perfil' : 'Entrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
