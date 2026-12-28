/**
 * SterilizationStation.tsx — Estació 4 · Esterilització, desinfecció i Spaulding.
 */

import { useRef, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import {
  CONTROLS,
  INSTRUMENTS,
  SPAULDING_LABELS,
  STERILIZATION_CHAIN,
  evaluateChain,
  evaluateControls,
  evaluateSpaulding,
  type ChainEvaluation,
  type ControlEvaluation,
  type ControlType,
  type SpauldingClass,
} from '../../lib/sterilization';

/** Ordre barrejat dels passos de la cadena (perquè l'alumne els ordeni). */
const SHUFFLED_CHAIN: readonly string[] = [
  'empaquetat',
  'neteja',
  'emmagatzematge',
  'inspeccio',
  'autoclau',
  'esbandit',
];

export default function SterilizationStation() {
  const { record, complete, completed } = useStation('esterilitzacio');
  const [classifications, setClassifications] = useState<Record<string, SpauldingClass>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [chain, setChain] = useState<string[]>([]);
  const [chainResult, setChainResult] = useState<ChainEvaluation | null>(null);
  const [controlAssignment, setControlAssignment] = useState<Record<ControlType, string>>({
    fisic: '',
    quimic: '',
    biologic: '',
  });
  const [controlResult, setControlResult] = useState<ControlEvaluation | null>(null);
  const completedRef = useRef(false);

  const allInstrumentsOk = (map: Record<string, SpauldingClass>): boolean =>
    INSTRUMENTS.every((inst) => map[inst.id] === inst.classification);

  const maybeComplete = async (flags: {
    instruments: boolean;
    chain: boolean;
    controls: boolean;
  }) => {
    if (flags.instruments && flags.chain && flags.controls && !completedRef.current) {
      completedRef.current = true;
      await complete('Spaulding, cadena d’esterilització i controls superats');
    }
  };

  const classify = async (instrumentId: string, answer: SpauldingClass) => {
    if (completed) return;
    const instrument = INSTRUMENTS.find((i) => i.id === instrumentId);
    if (!instrument) return;
    const res = evaluateSpaulding(instrument, answer);
    const nextMap = { ...classifications, [instrumentId]: answer };
    setClassifications(nextMap);
    setFeedback((prev) => ({ ...prev, [instrumentId]: res.message }));
    await record('spaulding', { isError: !res.correct, details: `${instrumentId}:${answer}` });
    await maybeComplete({
      instruments: allInstrumentsOk(nextMap),
      chain: chainResult?.passed === true,
      controls: controlResult?.passed === true,
    });
  };

  const pickChainStep = async (stepId: string) => {
    if (completed || chain.includes(stepId)) return;
    const next = [...chain, stepId];
    setChain(next);
    if (next.length < STERILIZATION_CHAIN.length) return;
    const res = evaluateChain(next);
    setChainResult(res);
    await record('chain_order', { isError: !res.passed, details: next.join('>') });
    await maybeComplete({
      instruments: allInstrumentsOk(classifications),
      chain: res.passed,
      controls: controlResult?.passed === true,
    });
  };

  const checkControls = async () => {
    if (completed) return;
    const res = evaluateControls(controlAssignment);
    setControlResult(res);
    await record('sterilization_controls', {
      isError: !res.passed,
      details: `${controlAssignment.fisic}|${controlAssignment.quimic}|${controlAssignment.biologic}`,
    });
    await maybeComplete({
      instruments: allInstrumentsOk(classifications),
      chain: chainResult?.passed === true,
      controls: res.passed,
    });
  };

  const resetChain = () => {
    setChain([]);
    setChainResult(null);
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Estació 4 · Esterilització, desinfecció i Spaulding
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Classifica els instruments segons Spaulding (crític, semicrític, no crític), ordena la
          cadena d’esterilització i relaciona cada control amb el que valida.
        </p>
        {completed && (
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
            <CheckCircle size={12} aria-hidden="true" /> Estació superada
          </span>
        )}
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">4A · Classificació de Spaulding</h3>
        <ul className="mt-3 space-y-2">
          {INSTRUMENTS.map((instrument) => {
            const chosen = classifications[instrument.id];
            return (
              <li key={instrument.id} className="rounded-lg border border-slate-100 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800">{instrument.name}</p>
                  <div
                    className="flex flex-wrap gap-1"
                    role="group"
                    aria-label={`Classificació de ${instrument.name}`}
                  >
                    {(Object.keys(SPAULDING_LABELS) as SpauldingClass[]).map((cls) => {
                      const active = chosen === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          aria-pressed={active}
                          disabled={completed}
                          onClick={() => void classify(instrument.id, cls)}
                          className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {SPAULDING_LABELS[cls]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {feedback[instrument.id] && (
                  <p
                    className={`mt-1.5 text-[11px] leading-relaxed ${
                      chosen === instrument.classification ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {feedback[instrument.id]}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">4B · Cadena d’esterilització</h3>
        <p className="mt-1 text-xs text-slate-500">
          Prem els passos en l’ordre correcte (de la neteja fins a l’emmagatzematge).
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SHUFFLED_CHAIN.map((stepId) => {
            const step = STERILIZATION_CHAIN.find((s) => s.id === stepId);
            if (!step) return null;
            const used = chain.includes(stepId);
            return (
              <button
                key={stepId}
                type="button"
                disabled={completed || used}
                onClick={() => void pickChainStep(stepId)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-blue-50 disabled:opacity-40"
              >
                {step.label}
              </button>
            );
          })}
        </div>
        <ol className="mt-3 space-y-1 text-[11px] text-slate-600">
          {chain.length === 0 ? (
            <li>—</li>
          ) : (
            chain.map((stepId) => (
              <li key={stepId}>
                {STERILIZATION_CHAIN.find((s) => s.id === stepId)?.label ?? stepId}
              </li>
            ))
          )}
        </ol>
        {chainResult && (
          <p
            className={`mt-2 text-[11px] font-semibold ${
              chainResult.passed ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {chainResult.message}
          </p>
        )}
        {chain.length > 0 && !chainResult?.passed && (
          <button
            type="button"
            onClick={resetChain}
            className="mt-2 text-[10px] font-bold text-slate-400 underline"
          >
            Esborra la seqüència
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-800">
          4C · Controls físics, químics i biològics
        </h3>
        <p className="mt-1 text-xs text-slate-500">Què valida cada control?</p>
        <div className="mt-3 space-y-2">
          {CONTROLS.map((control) => (
            <label key={control.id} className="block text-xs font-semibold text-slate-700">
              {control.label}
              <select
                value={controlAssignment[control.id]}
                disabled={completed}
                onChange={(e) =>
                  setControlAssignment((prev) => ({ ...prev, [control.id]: e.target.value }))
                }
                className="mt-0.5 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs font-normal"
              >
                <option value="">— tria què valida —</option>
                {CONTROLS.map((opt) => (
                  <option key={opt.id} value={opt.validates}>
                    {opt.validates}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={
              completed ||
              Object.values(controlAssignment).some((v) => v === '')
            }
            onClick={() => void checkControls()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Comprova els controls
          </button>
          {controlResult && (
            <p
              className={`text-[11px] font-semibold ${
                controlResult.passed ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {controlResult.message}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
