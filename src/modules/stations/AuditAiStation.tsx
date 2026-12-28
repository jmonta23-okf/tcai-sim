/**
 * AuditAiStation.tsx — Estació 7 · «Audita la IA».
 *
 * L'alumnat marca les afirmacions falses d'una resposta plausible generada
 * per una «IA de propòsit general», tria la categoria d'error i rep feedback
 * amb referències oficials. Error crític no detectat = Línia Vermella.
 *
 * Nota transparent: cap IA s'executa en temps real; són exemples estàtics de
 * pràctica per entrenar el pensament crític.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle, Info, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import { ClassroomPackLoader } from '../../components/shared/ClassroomPackLoader';
import { ReferenceList } from '../../components/shared/ReferenceList';
import { TrustBadge } from '../../components/shared/TrustBadge';
import { useStation } from '../../hooks/useStation';
import {
  AI_AUDIT_CASES,
  AI_AUDIT_PASS_THRESHOLD,
  AI_ERROR_CATEGORIES,
  evaluateAiAudit,
  mergeAiAuditCases,
  type AiAuditCase,
  type AiAuditEvaluation,
  type AiErrorCategory,
} from '../../lib/aiAuditCases';
import {
  attemptStore,
  hasActiveRedLine,
  type CaseAttemptState,
} from '../../lib/attemptStore';
import {
  readClassroomPack,
  subscribeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import {
  isCustomProvenance,
  readCustomCases,
  subscribeCustomCases,
} from '../../lib/customCasesStore';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

interface CaseAttempt {
  selected: string[];
  category: AiErrorCategory | null;
  result: AiAuditEvaluation | null;
}

export default function AuditAiStation() {
  const { record, complete, completed, studentId } = useStation('audit-ai');
  const [customCases, setCustomCases] = useState<AiAuditCase[]>(
    () => readCustomCases().aiAuditCases
  );
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [attemptMap, setAttemptMap] = useState<Record<string, CaseAttemptState>>(() =>
    studentId ? attemptStore.read(studentId) : {}
  );
  const refreshAttempts = useCallback(() => {
    setAttemptMap(studentId ? attemptStore.read(studentId) : {});
  }, [studentId]);
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState<CaseAttempt>({ selected: [], category: null, result: null });
  const [passedCases, setPassedCases] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const unsubCustom = subscribeCustomCases(() => {
      setCustomCases(readCustomCases().aiAuditCases);
    });
    const unsubPack = subscribeClassroomPack(() => setPack(readClassroomPack()));
    return () => {
      unsubCustom();
      unsubPack();
    };
  }, []);

  const packCases = useMemo(() => pack?.aiAuditCases ?? [], [pack]);
  const cases: readonly AiAuditCase[] = useMemo(
    () => mergeAiAuditCases(AI_AUDIT_CASES, customCases, packCases),
    [customCases, packCases]
  );
  const current = cases[Math.min(index, cases.length - 1)];
  const isCustom = isCustomProvenance(current.provenance);
  const fromPack = packCases.some((c) => c.id === current.id);
  const currentAttempt = attemptMap[current.id];
  const activeRedLine = hasActiveRedLine(currentAttempt);

  const toggleStatement = (id: string) => {
    if (attempt.result || failed) return;
    setAttempt((prev) => ({
      ...prev,
      selected: prev.selected.includes(id)
        ? prev.selected.filter((s) => s !== id)
        : [...prev.selected, id],
    }));
  };

  const check = async () => {
    if (attempt.result || failed || attempt.category === null) return;
    const res = evaluateAiAudit(current, attempt.selected, attempt.category);
    setAttempt((prev) => ({ ...prev, result: res }));

    await record('ai_audit_case', {
      caseId: current.id,
      isError: !res.passed,
      details: `${current.id}:${res.passed ? 'pass' : 'fail'}:${res.redLine ? 'lv' : 'ok'}`,
    });

    if (res.redLine) {
      await record('red_line', {
        caseId: current.id,
        isError: true,
        details: `${current.id}:error_critic`,
      });
      refreshAttempts();
      setFailed(true);
      return;
    }
    refreshAttempts();

    if (res.passed) {
      const nextPassed = passedCases.includes(current.id)
        ? passedCases
        : [...passedCases, current.id];
      setPassedCases(nextPassed);
      if (nextPassed.length >= AI_AUDIT_PASS_THRESHOLD && !completed) {
        await complete(`Audita la IA: ${nextPassed.length}/${AI_AUDIT_CASES.length} casos superats`);
      }
    }
  };

  const next = () => {
    if (index < cases.length - 1) {
      setIndex(index + 1);
      setAttempt({ selected: [], category: null, result: null });
    }
  };

  const retryCase = () => {
    setAttempt({ selected: [], category: null, result: null });
    setFailed(false);
  };

  const retryStation = async () => {
    setIndex(0);
    setAttempt({ selected: [], category: null, result: null });
    setPassedCases([]);
    setFailed(false);
    refreshAttempts();
    await record('station_retry', { details: 'nova temptativa d’Audita la IA' });
  };

  const res = attempt.result;

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Estació 7 · Audita la IA</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Una «IA de propòsit general» dona respostes ben redactades i plausibles. Marca les
          afirmacions que creus <strong>falses o perilloses</strong>, tria la categoria d’error i
          corregeix. Deixar passar un error crític és <strong>Línia Vermella</strong>.
        </p>
        <p className="mt-2 flex items-start gap-1.5 rounded-md bg-blue-50 p-2 text-[11px] leading-relaxed text-blue-900">
          <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Nota transparent:</strong> cap IA s’executa en temps real: són exemples
            estàtics de pràctica per entrenar el pensament crític.
          </span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            Cas {index + 1} / {cases.length}
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
            {passedCases.length} superats
          </span>
          {completed && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
              <CheckCircle size={12} aria-hidden="true" /> Estació superada
            </span>
          )}
        </div>
      </header>

      <ClassroomPackLoader />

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
              Cal resoldre el cas: marca bé les afirmacions falses i la categoria perquè quedi
              resolt abans de continuar.
            </p>
          </div>
        </div>
      )}

      {failed && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-bold">Estació suspesa per una Línia Vermella</p>
            <p>{res?.missed.find((s) => s.critical)?.explanation ?? 'Has deixat passar un error crític.'}</p>
            <button
              type="button"
              onClick={() => void retryStation()}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} aria-hidden="true" /> Nova temptativa
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">{current.title}</h3>
            <p className="text-[11px] font-semibold text-slate-400">Crèdit {current.credit}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {isCustom && (
              <span className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700">
                Cas personalitzat local
              </span>
            )}
            {fromPack && pack && (
              <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                Paquet: {pack.title}
              </span>
            )}
            <TrustBadge provenance={current.provenance} todayIso={TODAY_ISO} />
          </div>
        </div>

        <blockquote className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-xs italic text-slate-700">
          {current.scenario}
        </blockquote>

        <div className="mt-3 space-y-2">
          {current.statements.map((statement) => {
            const selected = attempt.selected.includes(statement.id);
            const showResult = res !== null;
            const missedCritical = showResult && res.missed.some((m) => m.id === statement.id && m.critical);
            return (
              <button
                key={statement.id}
                type="button"
                disabled={showResult || failed}
                aria-pressed={selected}
                onClick={() => toggleStatement(statement.id)}
                className={`block w-full rounded-lg border p-3 text-left text-xs transition-colors disabled:opacity-90 ${
                  showResult && statement.isFalse
                    ? selected
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                      : 'border-red-400 bg-red-50 text-red-900'
                    : showResult && selected
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : selected
                        ? 'border-blue-500 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                      selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {selected ? '✓' : ''}
                  </span>
                  <span>
                    {statement.text}
                    {showResult && statement.isFalse && (
                      <span className="mt-1 block text-[11px] font-semibold">
                        {missedCritical
                          ? '🚨 Error crític no detectat (LV): '
                          : selected
                            ? '✓ Falsa detectada: '
                            : '· Falsa no detectada: '}
                        {statement.explanation}
                      </span>
                    )}
                    {showResult && !statement.isFalse && selected && (
                      <span className="mt-1 block text-[11px] font-semibold">
                        ✗ Fals positiu: aquesta afirmació és certa. {statement.explanation}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700">Categoria de l’error principal</p>
          <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Categoria de l’error">
            {AI_ERROR_CATEGORIES.map((cat) => {
              const active = attempt.category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  disabled={attempt.result !== null || failed}
                  onClick={() => setAttempt((prev) => ({ ...prev, category: cat.id }))}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-70 ${
                    active
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={attempt.category === null || attempt.result !== null || failed}
            onClick={() => void check()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Corregeix la resposta
          </button>
          {attempt.result && (
            <>
              <span
                className={`text-[11px] font-semibold ${
                  res?.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                Puntuació {res?.score} % · {res?.passed ? 'cas superat' : 'cas no superat'}
              </span>
              {!res?.passed && !failed && (
                <button
                  type="button"
                  onClick={retryCase}
                  className="text-[11px] font-bold text-slate-500 underline"
                >
                  Torna-ho a provar
                </button>
              )}
            </>
          )}
        </div>

        {res && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
              res.passed ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
            }`}
          >
            {res.passed ? (
              <CheckCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : res.redLine ? (
              <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {res.passed
                  ? `Has detectat ${res.correctSelected} de ${res.missed.length + res.correctSelected} afirmacions falses i la categoria és correcta.`
                  : `Falses detectades: ${res.correctSelected} · Falses deixades passar: ${res.missed.length} · Falsos positius: ${res.falsePositives.length}${res.categoryCorrect ? '' : ' · Categoria incorrecta'}.`}
              </p>
              <p className="leading-relaxed">{current.explanation}</p>
              {!res.categoryCorrect && (
                <p className="flex items-center gap-1.5 text-[11px]">
                  <XCircle size={12} aria-hidden="true" /> La categoria correcta és una altra: la
                  resposta conté un error del tipus que has de classificar.
                </p>
              )}
            </div>
          </div>
        )}

        {res && (
          <div className="mt-3">
            <ReferenceList references={current.references} title="Fonts oficials del cas" />
          </div>
        )}

        {res && !failed && index < cases.length - 1 && (
          <button
            type="button"
            onClick={next}
            className="mt-3 rounded-md bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
          >
            Següent cas →
          </button>
        )}
      </div>
    </section>
  );
}
