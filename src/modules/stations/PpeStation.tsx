/**
 * PpeStation.tsx — Estació 2 · Higiene de mans (OMS), EPIs i aïllaments.
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import {
  DONNING_ORDER,
  DOFFING_ORDER,
  HAND_MOMENT_QUESTIONS,
  ISOLATION_LABELS,
  ISOLATION_SCENARIOS,
  PPE_STEP_LABELS,
  evaluateHandMoments,
  evaluateIsolation,
  evaluatePpeSequence,
  type HandMomentsResult,
  type IsolationType,
  type PpeEvaluation,
  type PpeStepId,
} from '../../lib/ppeIsolation';

const SHUFFLED_STEPS: readonly PpeStepId[] = ['guants', 'mascareta', 'ulleres', 'bata'];

export default function PpeStation() {
  const { record, complete, completed, persistedRedLine } = useStation('mans-epi');
  const [selectedMoments, setSelectedMoments] = useState<string[]>([]);
  const [momentsResult, setMomentsResult] = useState<HandMomentsResult | null>(null);
  const [sequenced, setSequenced] = useState<{ donning: PpeStepId[]; doffing: PpeStepId[] }>({
    donning: [],
    doffing: [],
  });
  const [sequenceResults, setSequenceResults] = useState<{
    donning: PpeEvaluation | null;
    doffing: PpeEvaluation | null;
  }>({ donning: null, doffing: null });
  const [isolationAnswers, setIsolationAnswers] = useState<Record<string, IsolationType>>({});
  const [isolationOk, setIsolationOk] = useState<Record<string, boolean>>({});
  const [isolationFeedback, setIsolationFeedback] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const blocked = failed || (persistedRedLine && !retrying);
  const [note, setNote] = useState<string | null>(null);

  const finish = async (flags: {
    moments: boolean;
    donning: boolean;
    doffing: boolean;
    isolation: boolean;
  }) => {
    if (flags.moments && flags.donning && flags.doffing && flags.isolation && !completed) {
      await complete('5 moments OMS + EPI + aïllaments superats');
    }
  };

  const checkMoments = async () => {
    if (blocked || completed) return;
    const res = evaluateHandMoments(selectedMoments);
    setMomentsResult(res);
    await record('hand_moments', {
      isError: !res.passed,
      details: `encerts:${res.selectedCorrect}/5`,
    });
    await finish({
      moments: res.passed,
      donning: sequenceResults.donning?.passed === true,
      doffing: sequenceResults.doffing?.passed === true,
      isolation: ISOLATION_SCENARIOS.every((s) => isolationOk[s.id] === true),
    });
  };

  const pickStep = async (kind: 'donning' | 'doffing', step: PpeStepId) => {
    if (blocked || completed) return;
    const current = sequenced[kind];
    if (current.includes(step) || current.length >= 4) return;
    const next = [...current, step];
    setSequenced((prev) => ({ ...prev, [kind]: next }));
    if (next.length < 4) return;

    const res = evaluatePpeSequence(kind, next);
    setSequenceResults((prev) => ({ ...prev, [kind]: res }));
    setNote(res.message);
    if (res.redLine) {
      await record('red_line', {
        caseId: kind === 'donning' ? 'ppe-donning' : 'ppe-doffing',
        isError: true,
        details: `${kind}:mascareta_abans_dels_guants`,
      });
      setFailed(true);
      return;
    }
    await record(kind === 'donning' ? 'ppe_donning' : 'ppe_doffing', {
      caseId: kind === 'donning' ? 'ppe-donning' : 'ppe-doffing',
      isError: !res.passed,
      details: next.join('>'),
    });
    await finish({
      moments: momentsResult?.passed === true,
      donning: kind === 'donning' ? res.passed : sequenceResults.donning?.passed === true,
      doffing: kind === 'doffing' ? res.passed : sequenceResults.doffing?.passed === true,
      isolation: ISOLATION_SCENARIOS.every((s) => isolationOk[s.id] === true),
    });
  };

  const answerIsolation = async (scenarioId: string, answer: IsolationType) => {
    if (blocked || completed) return;
    const scenario = ISOLATION_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    const ev = evaluateIsolation(scenario, answer);
    const nextOk = { ...isolationOk, [scenarioId]: ev.correct };
    setIsolationAnswers((prev) => ({ ...prev, [scenarioId]: answer }));
    setIsolationOk(nextOk);
    setIsolationFeedback((prev) => ({ ...prev, [scenarioId]: ev.message }));
    await record('isolation', {
      isError: !ev.correct,
      details: `${scenario.id}:${answer}`,
    });
    await finish({
      moments: momentsResult?.passed === true,
      donning: sequenceResults.donning?.passed === true,
      doffing: sequenceResults.doffing?.passed === true,
      isolation: ISOLATION_SCENARIOS.every((s) => nextOk[s.id] === true),
    });
  };

  const resetSequences = async () => {
    setSequenced({ donning: [], doffing: [] });
    setSequenceResults({ donning: null, doffing: null });
    setNote(null);
    setFailed(false);
    setRetrying(true);
    await record('station_retry', { details: 'repetició de seqüències EPI' });
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Estació 2 · Higiene de mans, EPIs i aïllaments
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tres mini-reptes: els 5 moments de l’OMS, la seqüència de col·locació i retirada d’EPI i el
          tipus d’aïllament de quatre escenaris. Retirar la mascareta abans que els guants
          contaminats és <strong>Línia Vermella</strong>.
        </p>
        {completed && (
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
            <CheckCircle size={12} aria-hidden="true" /> Estació superada
          </span>
        )}
      </header>

      {blocked && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-2">
            <p className="font-bold">Estació suspesa per una Línia Vermella</p>
            <p>
              {note ??
                'Tens una Línia Vermella registrada en aquesta estació. Cal resoldre-la amb una nova temptativa.'}
            </p>
            <button
              type="button"
              onClick={() => void resetSequences()}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} aria-hidden="true" /> Nova temptativa
            </button>
          </div>
        </div>
      )}

      {/* 2A · 5 moments de l'OMS */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">2A · Els 5 moments de la higiene de mans</h3>
        <p className="mt-1 text-xs text-slate-500">
          Marca només les situacions que són un dels 5 moments de l’OMS.
        </p>
        <ul className="mt-3 space-y-1.5">
          {HAND_MOMENT_QUESTIONS.map((q) => {
            const checked = selectedMoments.includes(q.id);
            return (
              <li key={q.id}>
                <label className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={blocked || completed}
                    onChange={(e) =>
                      setSelectedMoments((prev) =>
                        e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                      )
                    }
                    className="mt-0.5"
                  />
                  {q.text}
                </label>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={blocked || completed}
            onClick={() => void checkMoments()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Comprova els moments
          </button>
          {momentsResult && (
            <p
              className={`text-[11px] font-semibold ${
                momentsResult.passed ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {momentsResult.passed
                ? 'Correcte: has identificat els 5 moments de l’OMS.'
                : `Has marcat ${momentsResult.selectedCorrect}/5 moments correctes; revisa què falta o què sobra.`}
            </p>
          )}
        </div>
      </div>

      {/* 2B · EPI */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">2B · Col·locació i retirada d’EPI</h3>
        <p className="mt-1 text-xs text-slate-500">
          Prem els elements en l’ordre correcte. Col·locació: bata → mascareta → protecció ocular →
          guants. Retirada: de més contaminat a menys contaminat.
        </p>

        {(['donning', 'doffing'] as const).map((kind) => (
          <div key={kind} className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-700">
              {kind === 'donning' ? 'Col·locació (donning)' : 'Retirada segura (doffing)'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SHUFFLED_STEPS.map((step) => {
                const used = sequenced[kind].includes(step);
                return (
                  <button
                    key={step}
                    type="button"
                    disabled={blocked || completed || used || sequenced[kind].length >= 4}
                    onClick={() => void pickStep(kind, step)}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-blue-50 disabled:opacity-40"
                  >
                    {PPE_STEP_LABELS[step]}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              Seqüència: {sequenced[kind].length === 0
                ? '—'
                : sequenced[kind].map((s) => PPE_STEP_LABELS[s]).join(' → ')}
            </p>
            {sequenceResults[kind] && (
              <p
                className={`mt-1 flex items-start gap-1.5 text-[11px] font-semibold ${
                  sequenceResults[kind]?.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {sequenceResults[kind]?.passed ? (
                  <CheckCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                )}
                {sequenceResults[kind]?.message}
              </p>
            )}
            {kind === 'donning' && sequenced.donning.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSequenced((prev) => ({ ...prev, donning: [] }))
                }
                className="mt-2 text-[10px] font-bold text-slate-400 underline"
              >
                Esborra la seqüència de col·locació
              </button>
            )}
            {kind === 'doffing' && sequenced.doffing.length > 0 && (
              <button
                type="button"
                onClick={() => setSequenced((prev) => ({ ...prev, doffing: [] }))}
                className="mt-2 text-[10px] font-bold text-slate-400 underline"
              >
                Esborra la seqüència de retirada
              </button>
            )}
          </div>
        ))}
        <p className="mt-2 text-[11px] text-slate-400">
          Ordre de referència: {DONNING_ORDER.map((s) => PPE_STEP_LABELS[s]).join(' → ')} ·{' '}
          {DOFFING_ORDER.map((s) => PPE_STEP_LABELS[s]).join(' → ')}
        </p>
      </div>

      {/* 2C · Aïllaments */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">2C · Tipus d’aïllament</h3>
        <p className="mt-1 text-xs text-slate-500">
          Tria les precaucions adequades per a cada escenari clínic.
        </p>
        <ul className="mt-3 space-y-3">
          {ISOLATION_SCENARIOS.map((scenario) => (
            <li key={scenario.id} className="rounded-lg border border-slate-100 p-3">
              <p className="text-xs font-bold text-slate-800">{scenario.title}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                {scenario.description}
              </p>
              <div
                className="mt-2 flex flex-wrap gap-1"
                role="group"
                aria-label={`Aïllament per a ${scenario.title}`}
              >
                {(Object.keys(ISOLATION_LABELS) as IsolationType[]).map((type) => {
                  const selected = isolationAnswers[scenario.id] === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={selected}
                      disabled={blocked || completed}
                      onClick={() => void answerIsolation(scenario.id, type)}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                        selected
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {ISOLATION_LABELS[type]}
                    </button>
                  );
                })}
              </div>
              {isolationFeedback[scenario.id] && (
                <p
                  className={`mt-1.5 text-[11px] leading-relaxed ${
                    isolationOk[scenario.id] ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {isolationFeedback[scenario.id]}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
