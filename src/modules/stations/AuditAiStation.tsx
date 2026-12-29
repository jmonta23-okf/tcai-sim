/**
 * AuditAiStation.tsx — vista genèrica «Audita la IA» (exemple de plantilla).
 *
 * · Marca les afirmacions falses d'una resposta plausible i tria la categoria.
 * · Error crític no detectat = Línia Vermella. L'estat (cas en curs, selecció,
 *   superats, Línia Vermella i intents) es desa per alumne: canviar de vista o
 *   recarregar no el perd.
 * · Un cas amb Línia Vermella activa només es dona per superat amb un intent
 *   100 % correcte (res.post, sense falsos positius ni categoria errònia).
 * · Cada intent es registra amb `eventType: 'graded_attempt'`, `caseId`,
 *   `isRetry`, `curriculumTags` i una durada real > 0 ms.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Info,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { ClassroomPackLoader } from '../../components/shared/ClassroomPackLoader';
import { db, type LogRow } from '../../lib/db';
import { MODULE_COMPLETE_ACTION } from '../../lib/evidence';
import { logAction } from '../../lib/actionLogger';
import { nowMs } from '../../lib/clock';
import {
  attemptStore,
  hasActiveRedLine,
  type CaseAttemptState,
} from '../../lib/attemptStore';
import {
  emptyAuditProgress,
  readAuditProgress,
  writeAuditProgress,
  type AuditCaseDraft,
  type AuditProgressState,
} from '../../lib/auditProgress';
import {
  AI_ERROR_CATEGORIES,
  AI_AUDIT_CASES,
  evaluateAiAudit,
  evaluateAiAuditSession,
  isCaseResolved,
  mergeAiAuditCases,
  type AiAuditCase,
  type AiErrorCategory,
} from '../../lib/aiAuditCases';
import {
  readClassroomPack,
  subscribeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import { useAuthStore } from '../../store/useAuthStore';
import { ReferenceList } from '../../components/shared/ReferenceList';
import { TrustBadge } from '../../components/shared/TrustBadge';

const MODULE_ID = 'audit-ai';
const TODAY_ISO = new Date().toISOString().slice(0, 10);
const EMPTY_DRAFT: AuditCaseDraft = { selected: [], category: null, submitted: false };

export default function AuditAiStation() {
  const studentId = useAuthStore((s) => s.studentId);
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [progress, setProgress] = useState<AuditProgressState>(() =>
    studentId ? readAuditProgress(studentId) : emptyAuditProgress()
  );
  const [persisted, setPersisted] = useState<Record<string, CaseAttemptState>>(() =>
    studentId ? attemptStore.read(studentId) : {}
  );
  const [failed, setFailed] = useState(false);
  const [caseMessage, setCaseMessage] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  /** Instant en què s'ha obert el cas actual (per mesurar la durada real). */
  const caseStartedAt = useRef<number>(nowMs());

  const saveProgress = (next: AuditProgressState) => {
    setProgress(next);
    if (studentId) writeAuditProgress(studentId, next);
  };

  useEffect(() => {
    const unsubscribe = subscribeClassroomPack(() => {
      setPack(readClassroomPack());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    db.actionLogs
      .where('studentId')
      .equals(studentId)
      .toArray()
      .then((rows: LogRow[]) => {
        if (cancelled) return;
        setCompleted(
          rows.some((l) => l.moduleId === MODULE_ID && l.action === MODULE_COMPLETE_ACTION)
        );
        setPersisted(attemptStore.read(studentId));
      })
      .catch(() => {
        /* sense dades locals: es comença de zero */
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const packCases = useMemo(() => pack?.aiAuditCases ?? [], [pack]);
  // L'alumnat només veu els casos d'exemple + els del paquet d'aula carregat.
  // Els esborranys locals del docent (customCases) no són visibles fins exportar-los.
  const cases: readonly AiAuditCase[] = useMemo(
    () => mergeAiAuditCases(AI_AUDIT_CASES, packCases),
    [packCases]
  );
  const safeIndex = Math.min(Math.max(progress.index, 0), Math.max(cases.length - 1, 0));
  const current = cases[safeIndex];
  const draft = progress.attempts[current.id] ?? EMPTY_DRAFT;
  const category: AiErrorCategory | null = AI_ERROR_CATEGORIES.some(
    (c) => c.id === draft.category
  )
    ? (draft.category as AiErrorCategory)
    : null;
  const res =
    draft.submitted && category !== null
      ? evaluateAiAudit(current, draft.selected, category)
      : null;
  const currentState = persisted[current.id];
  const activeRedLine = hasActiveRedLine(currentState);
  const casePassed = progress.results[current.id]?.passed === true && !activeRedLine;
  const fromPack = packCases.some((c) => c.id === current.id);

  // En canviar de cas es reinicia el cronòmetre (el missatge local es neteja en canviar de cas).
  useEffect(() => {
    caseStartedAt.current = nowMs();
  }, [current.id]);

  const updateDraft = (patch: Partial<AuditCaseDraft>) => {
    const nextDraft: AuditCaseDraft = { ...draft, ...patch };
    saveProgress({
      ...progress,
      index: safeIndex,
      attempts: { ...progress.attempts, [current.id]: nextDraft },
    });
  };

  const toggleStatement = (id: string) => {
    if (res || failed) return;
    updateDraft({
      selected: draft.selected.includes(id)
        ? draft.selected.filter((s) => s !== id)
        : [...draft.selected, id],
    });
  };

  const check = async () => {
    if (!studentId || res || category === null || failed) return;
    const evaluation = evaluateAiAudit(current, draft.selected, category);
    const wasActiveRedLine = hasActiveRedLine(currentState);
    // Amb una Línia Vermella activa, el cas només queda resolt amb un intent
    // 100 % correcte (res.passed ja implica 100 % i categoria correcta).
    const passed = isCaseResolved(wasActiveRedLine, evaluation);

    const recorded = attemptStore.recordAttempt(studentId, current.id, {
      passed,
      redLine: evaluation.redLine,
    });
    setPersisted((prev) => ({ ...prev, [current.id]: recorded.state }));

    await logAction({
      studentId,
      moduleId: MODULE_ID,
      action: 'ai_audit_case',
      caseId: current.id,
      isError: !passed,
      isRetry: recorded.isRetry,
      startedAt: caseStartedAt.current,
      details: `${current.id}:${passed ? 'pass' : 'fail'}:${evaluation.redLine ? 'lv' : 'ok'}`,
    });

    const nextAttempts = {
      ...progress.attempts,
      [current.id]: { ...draft, submitted: true },
    };
    const nextResults = {
      ...progress.results,
      [current.id]: { passed, redLine: evaluation.redLine },
    };

    if (evaluation.redLine) {
      await logAction({
        studentId,
        moduleId: MODULE_ID,
        action: 'red_line',
        caseId: current.id,
        isError: true,
        isRetry: recorded.isRetry,
        details: `${current.id}:error_critic`,
      });
      saveProgress({
        ...progress,
        index: safeIndex,
        attempts: nextAttempts,
        results: nextResults,
      });
      setFailed(true);
      return;
    }

    const passedCases = passed
      ? [...new Set([...progress.passedCases, current.id])]
      : progress.passedCases;
    saveProgress({
      ...progress,
      index: safeIndex,
      attempts: nextAttempts,
      results: nextResults,
      passedCases,
    });

    if (wasActiveRedLine && !passed) {
      setFailed(true);
      setCaseMessage(
        'El cas encara té una Línia Vermella activa: cal resoldre’l amb un 100 % d’encert (cap afirmació falsa deixada passar, cap fals positiu i categoria correcta).'
      );
      return;
    }
    setFailed(false);
    if (!passed) {
      setCaseMessage(
        'Cas no superat: revisa les afirmacions falses, els falsos positius i la categoria; pots tornar-ho a provar.'
      );
      return;
    }
    setCaseMessage(null);

    const session = evaluateAiAuditSession(nextResults, cases);
    if (session.passed && !completed) {
      setCompleted(true);
      await logAction({
        studentId,
        moduleId: MODULE_ID,
        action: MODULE_COMPLETE_ACTION,
        details: `${session.passedCases}/${session.totalCases} casos auditats`,
      });
    }
  };

  const next = () => {
    if (!casePassed || safeIndex >= cases.length - 1) return;
    setFailed(false);
    setCaseMessage(null);
    saveProgress({ ...progress, index: safeIndex + 1 });
  };

  const prev = () => {
    if (safeIndex <= 0) return;
    setFailed(false);
    setCaseMessage(null);
    saveProgress({ ...progress, index: safeIndex - 1 });
  };

  const retryCase = () => {
    saveProgress({
      ...progress,
      index: safeIndex,
      attempts: { ...progress.attempts, [current.id]: { selected: [], category: null, submitted: false } },
    });
    setFailed(false);
    setCaseMessage(null);
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Estació 7 · Audita la IA</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Una «IA de propòsit general» dona respostes ben redactades i plausibles. Marca les
          afirmacions que creus <strong>falses o perilloses</strong>, tria la categoria d’error i
          corregeix. Deixar passar un error crític és una <strong>Línia Vermella</strong>.
        </p>
        <p className="mt-2 flex items-start gap-1.5 rounded-md bg-blue-50 p-2 text-xs leading-relaxed text-blue-900">
          <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            Cap IA s’executa en temps real: són exemples estàtics per entrenar el pensament crític.
          </span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            Cas {safeIndex + 1} / {cases.length}
          </span>
          {currentState && currentState.attempts > 0 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              Intent {currentState.attempts}
            </span>
          )}
          {completed && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
              <CheckCircle size={12} aria-hidden="true" /> Estació superada
            </span>
          )}
        </div>
      </header>

      <ClassroomPackLoader />

      {activeRedLine && !casePassed && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">
              Tens una Línia Vermella registrada en aquest cas (intent {currentState?.attempts ?? 0})
            </p>
            <p>
              Cal resoldre el cas amb un 100 % d’encert: marca bé les afirmacions falses i la
              categoria perquè quedi resolt abans de continuar.
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-800">{current.title}</h3>
            <p className="text-xs font-semibold text-slate-500">
              Crèdit {current.credit}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {fromPack && pack && (
              <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                Paquet: {pack.title}
              </span>
            )}
            <TrustBadge provenance={current.provenance} todayIso={TODAY_ISO} />
          </div>
        </div>
        {draft.submitted && draft.category !== null && res?.passed && casePassed && (
          <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <CheckCircle size={13} aria-hidden="true" /> Cas superat
          </p>
        )}

        <blockquote className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-xs italic text-slate-700">
          {current.scenario}
        </blockquote>

        <div className="mt-3 space-y-2">
          {current.statements.map((statement) => {
            const selected = draft.selected.includes(statement.id);
            const showResult = res !== null;
            const missedCritical =
              showResult && res.missed.some((m) => m.id === statement.id && m.critical);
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
                    className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                      selected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-400 bg-white'
                    }`}
                  >
                    {selected ? '✓' : ''}
                  </span>
                  <span>
                    {statement.text}
                    {showResult && statement.isFalse && (
                      <span className="mt-1 block text-xs font-semibold">
                        {missedCritical
                          ? '🚨 Error crític no detectat: '
                          : selected
                            ? '✓ Falsa detectada: '
                            : '· Falsa no detectada: '}
                        {statement.explanation}
                      </span>
                    )}
                    {showResult && !statement.isFalse && selected && (
                      <span className="mt-1 block text-xs font-semibold">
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
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  disabled={res !== null || failed}
                  onClick={() =>
                    updateDraft({ category: cat.id as AiErrorCategory })
                  }
                  className={`rounded-md border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-70 ${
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
            disabled={category === null || res !== null || failed}
            onClick={() => void check()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Corregeix la resposta
          </button>
          {res && (
            <>
              <span
                className={`text-xs font-semibold ${casePassed ? 'text-emerald-700' : 'text-red-700'}`}
              >
                Puntuació {res.score} % · {casePassed ? 'cas superat' : 'cas no superat'}
              </span>
              {!casePassed && !failed && (
                <button
                  type="button"
                  onClick={retryCase}
                  className="text-xs font-bold text-slate-600 underline"
                >
                  Torna-ho a provar
                </button>
              )}
            </>
          )}
        </div>

        {failed && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-800"
          >
            <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-2">
              <p className="font-semibold">
                {res?.redLine
                  ? 'Línia Vermella: has deixat passar un error crític'
                  : 'El cas encara no està resolt'}
              </p>
              <p>
                {caseMessage ??
                  res?.missed.find((s) => s.critical)?.explanation ??
                  'Revisa el cas i torna-ho a provar: amb una Línia Vermella activa cal un 100 % d’encert.'}
              </p>
              <button
                type="button"
                onClick={retryCase}
                className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
              >
                <RotateCcw size={12} aria-hidden="true" /> Torna-ho a provar
              </button>
            </div>
          </div>
        )}

        {res && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
              casePassed ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
            }`}
          >
            {casePassed ? (
              <CheckCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : res.redLine ? (
              <ShieldAlert size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {casePassed
                  ? `Has detectat ${res.correctSelected} de ${res.missed.length + res.correctSelected} afirmacions falses i la categoria és correcta.`
                  : `Falses detectades: ${res.correctSelected} · Falses deixades passar: ${res.missed.length} · Falsos positius: ${res.falsePositives.length}${res.categoryCorrect ? '' : ' · Categoria incorrecta'}.`}
              </p>
              <p className="leading-relaxed">{current.explanation}</p>
              {!res.categoryCorrect && (
                <p className="flex items-center gap-1.5 text-xs">
                  <XCircle size={12} aria-hidden="true" /> La categoria triada no coincideix amb la
                  de l’error principal del cas.
                </p>
              )}
              {caseMessage && !casePassed && <p>{caseMessage}</p>}
            </div>
          </div>
        )}

        {res && (
          <div className="mt-3">
            <ReferenceList references={current.references} title="Fonts oficials del cas" />
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {safeIndex > 0 && (
            <button
              type="button"
              onClick={prev}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              ← Cas anterior
            </button>
          )}
          {casePassed && safeIndex < cases.length - 1 && (
            <button
              type="button"
              onClick={next}
              className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
            >
              Següent cas →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
