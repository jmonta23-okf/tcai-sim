import { useEffect, useState, type FC, type ReactNode } from 'react';
import { BookOpen, ClipboardList, GraduationCap, ShieldCheck, UserCog } from 'lucide-react';
import { simulatorConfig } from './config/simulatorConfig';
import { useAuthStore } from './store/useAuthStore';
import RoleSelectorModal from './components/auth/RoleSelectorModal';
import RequireRole from './components/auth/RequireRole';
import { PanicRgpdButton } from './components/rgpd/PanicRgpdButton';
import { DocumentationModal } from './components/shared/DocumentationModal';
import { LicenseFooter } from './components/shared/LicenseFooter';
import { PwaNotice } from './components/shared/PwaNotice';
import { ReferenceList } from './components/shared/ReferenceList';
import StudentDebrief from './components/shared/StudentDebrief';
import TeacherDashboard from './modules/teacher/TeacherDashboard';
import WasteStation from './modules/stations/WasteStation';
import PpeStation from './modules/stations/PpeStation';
import VitalsStation from './modules/stations/VitalsStation';
import SterilizationStation from './modules/stations/SterilizationStation';
import OdontogramStation from './modules/stations/OdontogramStation';
import TrapCasesStation from './modules/stations/TrapCasesStation';
import AuditAiStation from './modules/stations/AuditAiStation';

const ROLE_LABEL: Record<string, string> = {
  student: 'Alumne TCAI',
  teacher: 'Docent',
};

const STATIONS = simulatorConfig.modules.filter((m) => m.id !== 'teacher');

const STATION_COMPONENTS: Record<string, FC> = {
  residus: WasteStation,
  'mans-epi': PpeStation,
  constants: VitalsStation,
  esterilitzacio: SterilizationStation,
  odontograma: OdontogramStation,
  'trap-cases': TrapCasesStation,
  'audit-ai': AuditAiStation,
};

export default function App() {
  const role = useAuthStore((s) => s.role);
  const studentId = useAuthStore((s) => s.studentId);
  const hasSelectedProfile = useAuthStore((s) => s.hasSelectedProfile);
  const isProfileModalOpen = useAuthStore((s) => s.isProfileModalOpen);
  const openProfileModal = useAuthStore((s) => s.openProfileModal);
  const restoreTeacherSession = useAuthStore((s) => s.restoreTeacherSession);

  const [view, setView] = useState<string>('residus');
  const [docsOpen, setDocsOpen] = useState(false);

  useEffect(() => {
    restoreTeacherSession();
  }, [restoreTeacherSession]);

  const isTeacher = role === 'teacher';
  const activeView = isTeacher ? 'teacher' : view === 'teacher' ? 'residus' : view;
  const showProfileModal = !hasSelectedProfile || isProfileModalOpen;
  const StationComponent = STATION_COMPONENTS[activeView];

  const navButton = (target: string, label: string, icon: ReactNode) => {
    const active = activeView === target;
    return (
      <button
        key={target}
        type="button"
        onClick={() => setView(target)}
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
          active ? 'bg-blue-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        {icon}
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src="/favicon.svg" alt="" width={32} height={32} className="rounded-lg" />
            <div>
              <p className="text-sm font-extrabold leading-tight text-slate-900">
                {simulatorConfig.name}
              </p>
              <p className="text-xs font-medium text-slate-600">
                v{simulatorConfig.version} · {simulatorConfig.cycleCode} · LOGSE (Decret 203/1997)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
              <ShieldCheck size={12} aria-hidden="true" />
              {ROLE_LABEL[role] ?? role}
            </span>
            <button
              type="button"
              onClick={() => setDocsOpen(true)}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <BookOpen size={12} aria-hidden="true" />
              Documentació
            </button>
            <button
              type="button"
              onClick={openProfileModal}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <UserCog size={12} aria-hidden="true" />
              Canviar de perfil
            </button>
            {role !== 'teacher' && (
              <PanicRgpdButton className="flex items-center rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100" />
            )}
          </div>
        </div>

        <nav
          aria-label="Estacions del simulador"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 pb-2"
        >
          {isTeacher ? (
            navButton('teacher', 'Panell docent', <ClipboardList size={14} aria-hidden="true" />)
          ) : (
            <>
              {STATIONS.map((station) =>
                navButton(
                  station.id,
                  station.label,
                  <span className="font-mono text-xs text-current" aria-hidden="true">
                    ●
                  </span>
                )
              )}
              {navButton('debrief', 'Resum i exportació', <GraduationCap size={14} aria-hidden="true" />)}
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-6">
        {isTeacher ? (
          <RequireRole
            allowed={['teacher']}
            onGoHome={() => setView('residus')}
            reason="El panell docent requereix el rol Docent (PIN)."
          >
            <TeacherDashboard />
          </RequireRole>
        ) : activeView === 'debrief' ? (
          <RequireRole
            allowed={['student']}
            onGoHome={() => setView('residus')}
            reason="El resum de l’alumne és per a l’alumnat TCAI. Canvia de perfil."
          >
            <StudentDebrief key={studentId} />
          </RequireRole>
        ) : StationComponent ? (
          <RequireRole
            allowed={['student']}
            onGoHome={() => setView('residus')}
            reason="Les estacions són per a l’alumnat TCAI. Canvia de perfil."
          >
            <StationComponent />
          </RequireRole>
        ) : null}

        <div className="mt-6 space-y-4">
          <ReferenceList references={simulatorConfig.sampleReferences} />
          <LicenseFooter />
        </div>
      </main>

      <PwaNotice />

      {showProfileModal && <RoleSelectorModal />}

      <DocumentationModal open={docsOpen} onClose={() => setDocsOpen(false)} />
    </div>
  );
}
