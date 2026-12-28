/**
 * VitalsStation.tsx — Estació 3 · Constants vitals, oxigenoteràpia i balanç hídric.
 */

import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import {
  HUMIDIFIER_OPTIONS,
  VITALS_CASES,
  VITAL_FLAG_LABELS,
  evaluateBalance,
  evaluateHumidifier,
  evaluateInflation,
  evaluateOxygenTarget,
  inflationRange,
  type BalanceEvaluation,
  type HumidifierEvaluation,
  type HumidifierId,
  type OxygenEvaluation,
  type VitalFlag,
  type VitalsCase,
} from '../../lib/vitalsBalance';

const O2_PRESETS = [
  { label: '88–92 %', min: 88, max: 92 },
  { label: '94–98 %', min: 94, max: 98 },
  { label: '95–100 %', min: 95, max: 100 },
] as const;

interface Results {
  inflation: boolean | null;
  o2: OxygenEvaluation | null;
  hum: HumidifierEvaluation | null;
  flags: boolean | null;
  balance: BalanceEvaluation | null;
}

const EMPTY_RESULTS: Results = { inflation: null, o2: null, hum: null, flags: null, balance: null };

interface CaseCardProps {
  caseData: VitalsCase;
  disabled: boolean;
  onRecord: (action: string, options?: { isError?: boolean; details?: string }) => Promise<void>;
  onDone: (caseId: string) => Promise<void>;
  onRedLine: (caseId: string, message: string) => Promise<void>;
}

function VitalsCaseCard({ caseData, disabled, onRecord, onDone, onRedLine }: CaseCardProps) {
  const [results, setResults] = useState<Results>(EMPTY_RESULTS);
  const [inflationInput, setInflationInput] = useState('');
  const [selectedFlags, setSelectedFlags] = useState<VitalFlag[]>([]);
  const [balanceInput, setBalanceInput] = useState({ in: '', out: '', bal: '', per: '' });
  const [notes, setNotes] = useState<string[]>([]);
  const doneNotified = useRef(false);

  const isComplete = (r: Results): boolean =>
    r.inflation === true &&
    r.o2?.correct === true &&
    r.hum?.correct === true &&
    r.flags === true &&
    r.balance?.passed === true;

  const apply = async (
    patch: Partial<Results>,
    log: { action: string; isError: boolean; details: string }
  ) => {
    const merged = { ...results, ...patch };
    setResults(merged);
    await onRecord(log.action, { isError: log.isError, details: log.details });
    if (isComplete(merged) && !doneNotified.current) {
      doneNotified.current = true;
      await onDone(caseData.id);
    }
  };

  const checkInflation = async () => {
    const value = Number(inflationInput.replace(',', '.'));
    const ok = Number.isFinite(value) && evaluateInflation(value, caseData.palpatedSystolic);
    const range = inflationRange(caseData.palpatedSystolic);
    setNotes((n) => [
      ...n,
      ok
        ? `Inflat correcte (${value} mmHg dins de ${range.min}–${range.max}).`
        : `Inflat incorrecte: amb un pols percebut de ${caseData.palpatedSystolic} mmHg, cal inflar entre ${range.min} i ${range.max} mmHg.`,
    ]);
    await apply({ inflation: ok }, { action: 'vitals_inflation', isError: !ok, details: `${caseData.id}:${value}` });
  };

  const checkO2 = async (preset: (typeof O2_PRESETS)[number]) => {
    const res = evaluateOxygenTarget(caseData, preset.min, preset.max);
    setNotes((n) => [...n, res.message]);
    await apply({ o2: res }, { action: 'vitals_o2_target', isError: !res.correct, details: `${caseData.id}:${preset.label}` });
    if (res.redLine) await onRedLine(caseData.id, res.message);
  };

  const checkHumidifier = async (option: HumidifierId) => {
    const res = evaluateHumidifier(option);
    setNotes((n) => [...n, res.message]);
    await apply({ hum: res }, { action: 'vitals_humidifier', isError: !res.correct, details: `${caseData.id}:${option}` });
    if (res.redLine) await onRedLine(caseData.id, res.message);
  };

  const checkFlags = async () => {
    const expected = caseData.expectedFlags;
    const ok =
      expected.length === selectedFlags.length && expected.every((f) => selectedFlags.includes(f));
    setNotes((n) => [
      ...n,
      ok
        ? 'Classificació de constants correcta.'
        : `Classificació incorrecta: esperaves ${expected.map((f) => VITAL_FLAG_LABELS[f]).join(', ') || 'cap'}.`,
    ]);
    await apply({ flags: ok }, { action: 'vitals_flags', isError: !ok, details: `${caseData.id}:${selectedFlags.join(',')}` });
  };

  const checkBalance = async () => {
    const answer = {
      totalIn: Number(balanceInput.in.replace(',', '.')),
      totalOut: Number(balanceInput.out.replace(',', '.')),
      balance: Number(balanceInput.bal.replace(',', '.')),
      perHour: Number(balanceInput.per.replace(',', '.')),
    };
    const res = evaluateBalance(caseData, answer);
    setNotes((n) => [...n, res.passed ? 'Balanç hídric correcte.' : res.errors.join(' ')]);
    await apply({ balance: res }, { action: 'vitals_balance', isError: !res.passed, details: `${caseData.id}:${answer.balance}` });
  };

  const v = caseData.vitals;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-bold text-slate-800">{caseData.title}</h3>
      <p className="text-[11px] font-semibold text-slate-400">{caseData.patient}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">{caseData.context}</p>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th scope="col" className="px-2 py-1.5 font-semibold">TA</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">FC</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">FR</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">Tª</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">SatO₂</th>
              <th scope="col" className="px-2 py-1.5 font-semibold">EVA</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-slate-100 font-mono text-slate-700">
              <td className="px-2 py-1.5">{v.taSys}/{v.taDia} mmHg</td>
              <td className="px-2 py-1.5">{v.fc}/min</td>
              <td className="px-2 py-1.5">{v.fr}/min</td>
              <td className="px-2 py-1.5">{v.temp.toString().replace('.', ',')} °C</td>
              <td className="px-2 py-1.5">{v.spo2} %</td>
              <td className="px-2 py-1.5">{v.eva}/10</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        {/* Inflat de la TA */}
        <div>
          <label htmlFor={`inflation-${caseData.id}`} className="block font-semibold text-slate-700">
            1) Inflat de la TA (últim pols percebut: {caseData.palpatedSystolic} mmHg)
          </label>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <input
              id={`inflation-${caseData.id}`}
              type="number"
              inputMode="numeric"
              value={inflationInput}
              disabled={disabled}
              onChange={(e) => setInflationInput(e.target.value)}
              placeholder="mmHg"
              className="w-24 rounded-md border border-slate-300 px-2 py-1.5"
            />
            <button
              type="button"
              disabled={disabled || inflationInput.trim() === ''}
              onClick={() => void checkInflation()}
              className="rounded-md bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-900 disabled:opacity-50"
            >
              Comprova inflat
            </button>
            {results.inflation !== null && (
              <span className={`font-semibold ${results.inflation ? 'text-emerald-700' : 'text-red-700'}`}>
                {results.inflation ? 'Correcte' : 'Incorrecte'}
              </span>
            )}
          </div>
        </div>

        {/* Objectiu SatO2 */}
        <div>
          <p className="font-semibold text-slate-700">2) Objectiu de SatO₂ amb oxigenoteràpia</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {O2_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={disabled}
                onClick={() => void checkO2(preset)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
            {results.o2 && (
              <span
                className={`self-center font-semibold ${
                  results.o2.correct ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {results.o2.correct ? 'Correcte' : results.o2.redLine ? 'Línia Vermella' : 'Incorrecte'}
              </span>
            )}
          </div>
        </div>

        {/* Hidratant */}
        <div>
          <p className="font-semibold text-slate-700">3) Hidratant per a l’oxigenoteràpia</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {HUMIDIFIER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => void checkHumidifier(opt.id)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {opt.label}
              </button>
            ))}
            {results.hum && (
              <span
                className={`self-center font-semibold ${
                  results.hum.correct ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {results.hum.correct ? 'Correcte' : results.hum.redLine ? 'Línia Vermella' : 'Incorrecte'}
              </span>
            )}
          </div>
        </div>

        {/* Classificació de constants */}
        <div>
          <p className="font-semibold text-slate-700">4) Marca les alteracions que presenta</p>
          <div className="mt-1 grid gap-1 sm:grid-cols-2">
            {(Object.keys(VITAL_FLAG_LABELS) as VitalFlag[]).map((flag) => (
              <label key={flag} className="flex cursor-pointer items-start gap-2 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={selectedFlags.includes(flag)}
                  disabled={disabled}
                  onChange={(e) =>
                    setSelectedFlags((prev) =>
                      e.target.checked ? [...prev, flag] : prev.filter((f) => f !== flag)
                    )
                  }
                  className="mt-0.5"
                />
                {VITAL_FLAG_LABELS[flag]}
              </label>
            ))}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => void checkFlags()}
              className="rounded-md bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-900 disabled:opacity-50"
            >
              Comprova la classificació
            </button>
            {results.flags !== null && (
              <span className={`font-semibold ${results.flags ? 'text-emerald-700' : 'text-red-700'}`}>
                {results.flags ? 'Correcte' : 'Incorrecte'}
              </span>
            )}
          </div>
        </div>

        {/* Balanç hídric */}
        <div>
          <p className="font-semibold text-slate-700">
            5) Balanç hídric de 24 h (inclou {caseData.insensible} mL de pèrdues insensibles)
          </p>
          <ul className="mt-1 grid gap-1 text-[11px] text-slate-500 sm:grid-cols-2">
            {caseData.entries.map((e) => (
              <li key={`in-${e.label}`}>Entrada · {e.label}: {e.ml} mL</li>
            ))}
            {caseData.exits.map((e) => (
              <li key={`out-${e.label}`}>Sortida · {e.label}: {e.ml} mL</li>
            ))}
          </ul>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ['in', 'Entrades (mL)'],
                ['out', 'Sortides (mL)'],
                ['bal', 'Balanç (mL)'],
                ['per', 'mL/h'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-[11px] font-semibold text-slate-600">
                {label}
                <input
                  type="number"
                  value={balanceInput[key]}
                  disabled={disabled}
                  onChange={(e) => setBalanceInput((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="mt-0.5 w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                />
              </label>
            ))}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <button
              type="button"
              disabled={disabled || Object.values(balanceInput).some((v2) => v2.trim() === '')}
              onClick={() => void checkBalance()}
              className="rounded-md bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-900 disabled:opacity-50"
            >
              Comprova el balanç
            </button>
            {results.balance && (
              <span
                className={`font-semibold ${
                  results.balance.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {results.balance.passed ? 'Correcte' : 'Incorrecte'}
              </span>
            )}
          </div>
        </div>

        {notes.length > 0 && (
          <ul className="space-y-1 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600">
            {notes.slice(-3).map((note, i) => (
              <li key={`${i}-${note}`} className="flex items-start gap-1.5">
                {note.startsWith('Correcte') ||
                note.startsWith('Inflat correcte') ||
                note.startsWith('Balanç hídric correcte') ||
                note.startsWith('Classificació de constants correcta') ? (
                  <CheckCircle size={12} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                )}
                {note}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function VitalsStation() {
  const { record, complete, completed, persistedRedLine } = useStation('constants');
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [redLineMessage, setRedLineMessage] = useState('');
  const blocked = failed || (persistedRedLine && !retrying);

  const handleDone = async (caseId: string) => {
    if (done[caseId]) return;
    const next = { ...done, [caseId]: true };
    setDone(next);
    if (VITALS_CASES.every((c) => next[c.id]) && !completed) {
      await complete('3 casos de constants, O₂ i balanç hídric superats');
    }
  };

  const handleRedLine = async (caseId: string, message: string) => {
    await record('red_line', { isError: true, details: `${caseId}:${message.slice(0, 80)}` });
    setFailed(true);
    setRedLineMessage(message);
  };

  const reset = async () => {
    setDone({});
    setFailed(false);
    setRetrying(true);
    setRedLineMessage('');
    await record('station_retry', { details: 'nova temptativa' });
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Estació 3 · Constants vitals, oxigenoteràpia i balanç hídric
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tres casos ficticis. Recorda: l’inflat de la TA és de 20–30 mmHg per sobre de l’últim pols
          percebut; en MPOC l’objectiu és 88–92 % (mai 95–100 %); amb oxigen només s’usa hidratant
          hidrosoluble. Buscar SatO₂ &gt; 95 % en MPOC o aplicar vaselina amb O₂ és{' '}
          <strong>Línia Vermella</strong>.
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
              {redLineMessage ||
                'Tens una Línia Vermella registrada en aquesta estació. Cal resoldre-la amb una nova temptativa.'}
            </p>
            <button
              type="button"
              onClick={() => void reset()}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} aria-hidden="true" /> Nova temptativa
            </button>
          </div>
        </div>
      )}

      {VITALS_CASES.map((caseData) => (
        <VitalsCaseCard
          key={`${caseData.id}-${blocked ? 'reset' : 'run'}`}
          caseData={caseData}
          disabled={blocked || completed}
          onRecord={record}
          onDone={handleDone}
          onRedLine={handleRedLine}
        />
      ))}
    </section>
  );
}
