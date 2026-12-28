/**
 * WasteStation.tsx — Estació 1 · Residus sanitaris (Decret 27/1999).
 */

import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle, RotateCcw, ShieldAlert } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import {
  WASTE_GROUPS,
  WASTE_ITEMS,
  evaluateWasteAssignment,
  evaluateWasteBatch,
  type WasteGroup,
} from '../../lib/waste';

export default function WasteStation() {
  const { record, complete, completed, persistedRedLine } = useStation('residus');
  const [assignments, setAssignments] = useState<Record<string, WasteGroup>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const blocked = failed || (persistedRedLine && !retrying);

  const batch = useMemo(() => evaluateWasteBatch(assignments), [assignments]);
  const pending = WASTE_ITEMS.length - Object.keys(assignments).length;

  const assign = async (itemId: string, group: WasteGroup) => {
    if (blocked || completed) return;
    const item = WASTE_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    const res = evaluateWasteAssignment(item, group);
    const next = { ...assignments, [itemId]: group };
    setAssignments(next);
    setFeedback((prev) => ({ ...prev, [itemId]: res.message }));
    setMessage(res.message);

    if (res.redLine) {
      await record('red_line', { isError: true, details: `${item.id}:${group}` });
      setFailed(true);
      return;
    }
    await record('waste_classify', { isError: !res.correct, details: `${item.id}:${group}` });
    if (evaluateWasteBatch(next).passed) {
      await complete(`Lot complet: ${WASTE_ITEMS.length}/${WASTE_ITEMS.length} sense Línies Vermelles`);
    }
  };

  const reset = async () => {
    setAssignments({});
    setFeedback({});
    setMessage(null);
    setFailed(false);
    setRetrying(true);
    await record('station_retry', { isError: false, details: 'nova temptativa' });
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Estació 1 · Residus sanitaris</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Classifica cada residu en el Grup I, II, III o IV segons el Decret 27/1999. Els punxants,
          tallants i citotòxics tenen <strong>Línia Vermella</strong>: si els llences a un grup
          incorrecte, l’estació queda suspesa.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
            {Object.keys(assignments).length} / {WASTE_ITEMS.length} classificats
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
            {batch.correct} correctes
          </span>
          {completed && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-white">
              <CheckCircle size={12} aria-hidden="true" /> Estació superada
            </span>
          )}
        </div>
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
              {message ??
                'Tens una Línia Vermella registrada en aquesta estació. Cal resoldre-la amb una nova temptativa.'}
            </p>
            <button
              type="button"
              onClick={reset}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-white px-2.5 py-1.5 font-bold text-red-700 hover:bg-red-100"
            >
              <RotateCcw size={12} aria-hidden="true" /> Nova temptativa
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {WASTE_GROUPS.map((g) => (
          <div key={g.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold text-slate-700">{g.name}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{g.description}</p>
          </div>
        ))}
      </div>

      <ol className="space-y-2">
        {WASTE_ITEMS.map((item, index) => {
          const chosen = assignments[item.id];
          return (
            <li
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-3"
              data-waste-item={item.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800">
                  <span className="mr-1 text-slate-400">{index + 1}.</span>
                  {item.name}
                </p>
                <div className="flex flex-wrap gap-1" role="group" aria-label={`Grup per a ${item.name}`}>
                  {WASTE_GROUPS.map((g) => {
                    const active = chosen === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        disabled={blocked || completed}
                        onClick={() => void assign(item.id, g.id)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-60 ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {feedback[item.id] && (
                <p
                  className={`mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed ${
                    chosen === item.group ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {chosen === item.group ? (
                    <CheckCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  )}
                  {feedback[item.id]}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {pending === 0 && !blocked && !completed && !batch.passed && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          Has classificat tot el lot, però hi ha {batch.errors.length} error(s): revisa els
          elements marcats en vermell i corregeix-los.
        </p>
      )}
    </section>
  );
}
