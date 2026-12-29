/**
 * TrapCasesStation.tsx — Estació 6 · Trap Cases i Línies Vermelles.
 *
 * 12 casos ficticis amb temporitzador, 3 opcions, feedback raonat i
 * referències oficials. Els casos marcats LV són hard gates: equivocar-los
 * suspèn l'estació.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle, Clock, ShieldAlert, XCircle } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import { STORAGE_PREFIX, simulatorConfig } from '../../config/simulatorConfig';
import { ClassroomPackLoader } from '../../components/shared/ClassroomPackLoader';
import { ReferenceList } from '../../components/shared/ReferenceList';
import { TrustBadge } from '../../components/shared/TrustBadge';
import {
  hasActiveRedLine,
  attemptStore,
  type CaseAttemptState,
} from '../../lib/attemptStore';
import {
  readClassroomPack,
  subscribeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import {
  TRAP_CASES,
  TRAP_CASE_TIME_SECONDS,
  evaluateTrapCase,
  evaluateTrapSession,
  mergeTrapCases,
  type TrapCase,
  type TrapEvaluation,
} from '../../lib/trapCases';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

interface TrapProgress {
  index: number;
  answers: Record<string, number>;
  failed: boolean;
  timeLeft: number;
}

function trapProgressKey(studentId: string): string {
  return `${STORAGE_PREFIX}:trap-progress:${simulatorConfig.id}:${studentId.trim().toUpperCase()}`;
}

function readTrapProgress(studentId: string): TrapProgress {
  const fallback: TrapProgress = { index: 0, answers: {}, failed: false, timeLeft: TRAP_CASE_TIME_SECONDS };
  try {
    if (!studentId) return fallback;
    const raw = window.localStorage.getItem(trapProgressKey(studentId));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return fallback;
    const obj = parsed as Partial<TrapProgress>;
    return {
      index: typeof obj.index === 'number' && obj.index >= 0 ? Math.floor(obj.index) : 0,
      answers:
        obj.answers && typeof obj.answers === 'object' ? (obj.answers as Record<string, number>) : {},
      failed: obj.failed === true,
      timeLeft:
        typeof obj.timeLeft === 'number' && obj.timeLeft >= 0
          ? Math.floor(obj.timeLeft)
          : TRAP_CASE_TIME_SECONDS,
    };
  } catch {
    return fallback;
  }
}

function writeTrapProgress(studentId: string, progress: TrapProgress): void {
  try {
    if (!studentId) return;
    window.localStorage.setItem(trapProgressKey(studentId), JSON.stringify(progress));
  } catch {
    /* quota exhaurida o mode privat: el progrés queda només a la vista */
  }
}

export default function TrapCasesStation() {
  const { record, complete, completed, studentId } = useStation('trap-cases');
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [attemptMap, setAttemptMap] = useState<Record<string, CaseAttemptState>>(() =>
    studentId ? attemptStore.read(studentId) : {}
  );
  const refreshAttempts = useCallback(() => {
    setAttemptMap(studentId ? attemptStore.read(studentId) : {});
  }, [studentId]);
  const initial = useMemo(() => readTrapProgress(studentId), [studentId]);
  const [index, setIndex] = useState(initial.index);
  const [answers, setAnswers] = useState<Record<string, number>>(initial.answers);
  const [feedback, setFeedback] = useState<TrapEvaluation | null>(null);
  const [timeLeft, setTimeLeft] = useState(initial.timeLeft);
  const [failed, setFailed] = useState(initial.failed);

  useEffect(() => {
    const unsubPack = subscribeClassroomPack(() => setPack(readClassroomPack()));
    return unsubPack;
  }, []);

  // Progrés persistent per alumne: canviar d'estació o recarregar no el perd.
  useEffect(() => {
    writeTrapProgress(studentId, { index, answers, failed, timeLeft });
  }, [studentId, index, answers, failed, timeLeft]);

  const packCases = useMemo(() => pack?.trapCases ?? [], [pack]);
  const cases: readonly TrapCase[] = useMemo(
    () => mergeTrapCases(TRAP_CASES, packCases),
    [packCases]
  );
  const trapCase = cases[Math.min(index, cases.length - 1)];
  const fromPack = packCases.some((c) => c.id === trapCase.id);
  const currentAttempt = attemptMap[trapCase.id];
  const activeRedLine = hasActiveRedLine(currentAttempt);
  const answered = answers[trapCase.id] !== undefined;
  const expired = timeLeft === 0 && !answered;

  useEffect(() => {
    if (answered || completed) return;
    const id = window.setInterval(() => setTimeLeft((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [answered, completed, index]);

  const session = useMemo(() => evaluateTrapSession(answers, cases), [answers, cases]);
  const allAnswered = Object.keys(answers).length === cases.length;

  const answer = async (optionIndex: number) => {
    if (answered || expired || failed) return;
    const res = evaluateTrapCase(trapCase, optionIndex);
    setAnswers((prev) => ({ ...prev, [trapCase.id]: optionIndex }));
    setFeedback(res);
    await record('trap_answer', {
      caseId: trapCase.id,
      isError: !res.correct,
      details: `${trapCase.id}:${res.correct ? 'ok' : 'ko'}`,
    });
    if (res.redLine) {
      await record('red_line', {
        caseId: trapCase.id,
        isError: true,
        details: `${trapCase.id}:${trapCase.lvTag ?? 'LV'}`,
      });
      setFailed(true);
    }
    refreshAttempts();

    if (Object.keys(answers).length + 1 === cases.length) {
      const nextAnswers = { ...answers, [trapCase.id]: optionIndex };
      const nextSession = evaluateTrapSession(nextAnswers, cases);
      if (nextSession.passed && !completed) {
        await complete(`${nextSession.correct}/${nextSession.total} Trap Cases sense cap Línia Vermella`);
      }
    }
  };

  const markTimeout = async () => {
    if (answered) return;
    await record('trap_answer', {
      caseId: trapCase.id,
      isError: true,
      details: `${trapCase.id}:timeout`,
    });
    refreshAttempts();
    setAnswers((prev) => ({ ...prev, [trapCase.id]: -1 }));
    setFeedback({
      correct: false,
      redLine: trapCase.isRedLine,
      message: 'Temps exhaurit: el cas compta com a no respost.',
    });
  };

  const next = () => {
    if (failed || activeRedLine || index >= cases.length - 1) return;
    setIndex(index + 1);
    setFeedback(null);
    setTimeLeft(TRAP_CASE_TIME_SECONDS);
  };

  const prev = () => {
    if (failed || activeRedLine || index <= 0) return;
    setIndex(index - 1);
    setFeedback(null);
    setTimeLeft(TRAP_CASE_TIME_SECONDS);
  };

  const retry = () => {
    setIndex(0);
    setAnswers({});
    setFeedback(null);
    setFailed(false);
    setTimeLeft(TRAP_CASE_TIME_SECONDS);
    refreshAttempts();
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Estació 6 · Trap Cases i Línies Vermelles</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          12 situacions reals d’aula. Cada cas té 3 opcions, una explicació raonada i referències
          oficials. Els casos amb <strong>LV</strong> són crítics: equivocar-los suspèn l’estació.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            Cas {index + 1} / {cases.length}
          </span>
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 ${
              expired ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-700'
            }`}
          >
            <Clock size={12} aria-hidden="true" /> {timeLeft}s
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
            {session.correct} correctes
          </span>
          {completed && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
              <CheckCircle size={12} aria-hidden="true" /> Estació superada
            </span>
          )}
        </div>
      </header>

      <ClassroomPackLoader />

      {failed && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-bold">
              Estació suspesa per una Línia Vermella ({trapCase.lvTag ?? 'LV'})
            </p>
            <p>{feedback?.message}</p>
            <button
              type="button"
              onClick={retry}
              className="rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              Nova temptativa
            </button>
          </div>
        </div>
      )}

      {!failed && activeRedLine && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              Tens una Línia Vermella registrada en aquest cas (intent {currentAttempt?.attempts ?? 0})
            </p>
            <p>
              Cal resoldre el cas: respon correctament aquest cas perquè quedi resolt abans de
              continuar.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-slate-800">{trapCase.title}</h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
            Crèdit {trapCase.credit}
          </span>
          {trapCase.isRedLine && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
              Línia Vermella {trapCase.lvTag ?? ''}
            </span>
          )}
          {fromPack && pack && (
            <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
              Paquet: {pack.title}
            </span>
          )}
          <TrustBadge provenance={trapCase.provenance} todayIso={TODAY_ISO} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{trapCase.scenario}</p>

        <div className="mt-3 space-y-1.5">
          {trapCase.options.map((option, optionIndex) => {
            const chosen = answers[trapCase.id] === optionIndex;
            const isCorrect = optionIndex === trapCase.correctIndex;
            const showResult = answered && feedback !== null;
            return (
              <button
                key={option}
                type="button"
                disabled={answered || expired || failed}
                onClick={() => void answer(optionIndex)}
                className={`block w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors disabled:opacity-80 ${
                  showResult && isCorrect
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                    : showResult && chosen
                      ? 'border-red-400 bg-red-50 text-red-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>

        {expired && !answered && !failed && (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void markTimeout()}
              className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
            >
              Temps exhaurit: registra-ho i continua
            </button>
          </div>
        )}

        {feedback && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
              feedback.correct
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-red-50 text-red-800'
            }`}
          >
            {feedback.correct ? (
              <CheckCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : feedback.redLine ? (
              <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <p className="leading-relaxed">{feedback.message}</p>
          </div>
        )}

        {feedback && (
          <div className="mt-3">
            <ReferenceList references={trapCase.references} title="Fonts oficials del cas" />
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {index > 0 && (
            <button
              type="button"
              onClick={prev}
              disabled={failed || activeRedLine}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              ← Cas anterior
            </button>
          )}
          {(answered || expired) && index < cases.length - 1 && !failed && !activeRedLine && (
            <button
              type="button"
              onClick={next}
              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              Següent cas →
            </button>
          )}
        </div>
      </div>

      {allAnswered && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            {session.passed ? (
              <CheckCircle size={15} className="text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle size={15} className="text-amber-600" aria-hidden="true" />
            )}
            Resum de la sessió: {session.correct} / {session.total} correctes
          </h3>
          {session.lvFailed.length > 0 ? (
            <p className="mt-1 text-xs text-red-700">
              Línies Vermelles fallades: {session.lvFailed.join(', ')}. Cal repetir-les per superar
              l’estació.
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-600">
              Cap Línia Vermella fallada.{' '}
              {session.passed ? 'Estació superada.' : 'Per superar-la calen 10 o més encerts.'}
            </p>
          )}
          {!session.passed && (
            <button
              type="button"
              onClick={retry}
              className="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Torna a començar
            </button>
          )}
        </div>
      )}
    </section>
  );
}
