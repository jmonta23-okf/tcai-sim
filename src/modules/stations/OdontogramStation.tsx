/**
 * OdontogramStation.tsx — Estació 5 · Registre d'odontogrames FDI (SVG).
 *
 * El TCAI transcriu el que dicta l'odontòleg (LOPS 44/2003): registra i
 * prepara el material, mai no diagnostica. Tota correcció deixa traçabilitat
 * (Llei 41/2002): zero Tipp-Ex.
 */

import { useMemo, useState } from 'react';
import { CheckCircle, Eraser, Info } from 'lucide-react';
import { useStation } from '../../hooks/useStation';
import {
  DICTATION_CASES,
  FDI_ADULT_TEETH,
  FDI_DECIDUOUS_TEETH,
  SURFACES,
  TOOTH_STATES,
  WHOLE_TOOTH_STATES,
  evaluateOdontogram,
  mapToEntries,
  setSurfaceState,
  type OdontogramEvaluation,
  type Surface,
  type ToothStateId,
} from '../../lib/odontogram';

const ZONE_W = 44;
const ZONE_H = 44;
const CELL = 48;
const UPPER_Y = 22;
const LOWER_Y = 82;

const ZONE_RECTS: Record<Surface, { x: number; y: number; w: number; h: number }> = {
  V: { x: 0, y: 0, w: ZONE_W, h: 11 },
  L: { x: 0, y: ZONE_H - 11, w: ZONE_W, h: 11 },
  M: { x: 0, y: 11, w: 11, h: ZONE_H - 22 },
  D: { x: ZONE_W - 11, y: 11, w: 11, h: ZONE_H - 22 },
  O: { x: 11, y: 11, w: ZONE_W - 22, h: ZONE_H - 22 },
};

const STATE_COLOR: Record<ToothStateId, string> = Object.fromEntries(
  TOOTH_STATES.map((s) => [s.id, s.color])
) as Record<ToothStateId, string>;

const STATE_LABEL: Record<ToothStateId, string> = Object.fromEntries(
  TOOTH_STATES.map((s) => [s.id, s.label])
) as Record<ToothStateId, string>;

const SURFACE_LABEL: Record<Surface, string> = Object.fromEntries(
  SURFACES.map((s) => [s.id, s.label])
) as Record<Surface, string>;

interface ToothProps {
  tooth: number;
  x: number;
  y: number;
  map: Readonly<Record<string, ToothStateId>>;
  labelBelow: boolean;
  disabled: boolean;
  onPick: (tooth: number, surface: Surface) => void;
}

function Tooth({ tooth, x, y, map, labelBelow, disabled, onPick }: ToothProps) {
  const whole = map[`${tooth}:O`];
  const wholeIsWhole = whole !== undefined && WHOLE_TOOTH_STATES.includes(whole);
  const labelY = labelBelow ? y + ZONE_H + 14 : y - 6;

  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={0}
        y={0}
        width={ZONE_W}
        height={ZONE_H}
        fill={wholeIsWhole ? STATE_COLOR[whole] : '#ffffff'}
        fillOpacity={wholeIsWhole ? 0.55 : 1}
        stroke="#334155"
        strokeWidth={1}
        rx={3}
      />
      {(Object.keys(ZONE_RECTS) as Surface[]).map((surface) => {
        const rect = ZONE_RECTS[surface];
        const state = map[`${tooth}:${surface}`];
        const fill = state ? STATE_COLOR[state] : 'transparent';
        return (
          <rect
            key={surface}
            x={rect.x}
            y={rect.y}
            width={rect.w}
            height={rect.h}
            fill={fill}
            stroke="#cbd5e1"
            strokeWidth={0.6}
            className={disabled ? '' : 'cursor-pointer'}
            onClick={() => {
              if (!disabled) onPick(tooth, surface);
            }}
          >
            <title>{`Dent ${tooth} · ${SURFACE_LABEL[surface]}${state ? ` · ${STATE_LABEL[state]}` : ''}`}</title>
          </rect>
        );
      })}
      <text
        x={ZONE_W / 2}
        y={labelY}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        fill="#334155"
      >
        {tooth}
      </text>
    </g>
  );
}

export default function OdontogramStation() {
  const { record, complete, completed } = useStation('odontograma');
  const [deciduous, setDeciduous] = useState(false);
  const [palette, setPalette] = useState<ToothStateId>('carie');
  const [caseId, setCaseId] = useState(DICTATION_CASES[0].id);
  const [surfaceMap, setSurfaceMap] = useState<Record<string, ToothStateId>>({});
  const [evaluation, setEvaluation] = useState<OdontogramEvaluation | null>(null);
  const [casePassed, setCasePassed] = useState<Record<string, boolean>>({});

  const currentCase = DICTATION_CASES.find((c) => c.id === caseId) ?? DICTATION_CASES[0];
  const teeth = deciduous ? FDI_DECIDUOUS_TEETH : FDI_ADULT_TEETH;
  const half = teeth.length / 2;
  const upper = teeth.slice(0, half);
  const lower = teeth.slice(half);
  const svgWidth = Math.max(upper.length, lower.length) * CELL + 8;

  const rows = useMemo(
    () => [
      { teeth: upper, y: UPPER_Y, labelBelow: false },
      { teeth: lower, y: LOWER_Y, labelBelow: true },
    ],
    [upper, lower]
  );

  const pickZone = (tooth: number, surface: Surface) => {
    if (completed) return;
    const targetSurface = WHOLE_TOOTH_STATES.includes(palette) ? 'O' : surface;
    const key = `${tooth}:${targetSurface}`;
    const nextState: ToothStateId = surfaceMap[key] === palette ? 'sa' : palette;
    setSurfaceMap((prev) => setSurfaceState(prev, tooth, targetSurface, nextState));
    setEvaluation(null);
  };

  const selectCase = (id: string) => {
    setCaseId(id);
    setSurfaceMap({});
    setEvaluation(null);
  };

  const clearGraph = () => {
    setSurfaceMap({});
    setEvaluation(null);
  };

  const checkDictation = async () => {
    if (completed) return;
    const res = evaluateOdontogram(mapToEntries(surfaceMap), currentCase.findings);
    setEvaluation(res);
    await record('odontogram_check', {
      isError: !res.passed,
      details: `${currentCase.id}:${res.score}`,
    });
    if (res.passed) {
      const next = { ...casePassed, [currentCase.id]: true };
      setCasePassed(next);
      if (DICTATION_CASES.every((c) => next[c.id]) && !completed) {
        await complete('Els 3 dictats FDI registrats superfície a superfície');
      }
    }
  };

  return (
    <section className="space-y-4">
      <header className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Estació 5 · Registre d’odontogrames FDI</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Tria una troballa a la paleta i pinta les superfícies que dicta l’odontòleg. Per a corona,
          endodòncia, absència i implant es fa servir la superfície oclusal (O).
        </p>
        <p className="mt-2 flex items-start gap-1.5 rounded-md bg-blue-50 p-2 text-[11px] leading-relaxed text-blue-900">
          <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>LOPS 44/2003:</strong> el TCAI transcriu el que dicta l’odontòleg i prepara el
            material; mai no diagnostica. <strong>Llei 41/2002:</strong> zero Tipp-Ex; tota correcció
            deixa traçabilitat.
          </span>
        </p>
        {completed && (
          <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
            <CheckCircle size={12} aria-hidden="true" /> Estació superada
          </span>
        )}
      </header>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">Odontograma</h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={deciduous}
                onChange={(e) => {
                  setDeciduous(e.target.checked);
                  clearGraph();
                }}
              />
              Dentició temporal (20 peces)
            </label>
            <button
              type="button"
              onClick={clearGraph}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-2 py-1 font-bold text-slate-600 hover:bg-slate-50"
            >
              <Eraser size={12} aria-hidden="true" /> Neteja el gràfic
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Paleta de troballes">
          {TOOTH_STATES.map((state) => {
            const active = palette === state.id;
            return (
              <button
                key={state.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPalette(state.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-bold ${
                  active
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                  style={{ backgroundColor: state.color }}
                  aria-hidden="true"
                />
                {state.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-100 bg-slate-50 p-2">
          <svg
            viewBox={`0 0 ${svgWidth} ${LOWER_Y + ZONE_H + 24}`}
            width={svgWidth}
            height={LOWER_Y + ZONE_H + 24}
            role="img"
            aria-label={`Odontograma FDI ${deciduous ? 'temporal' : 'adult'} amb ${teeth.length} peces`}
          >
            {rows.map((row, rowIndex) => (
              <g key={`row-${rowIndex}`}>
                {row.teeth.map((tooth, i) => (
                  <Tooth
                    key={tooth}
                    tooth={tooth}
                    x={i * CELL + 4}
                    y={row.y}
                    map={surfaceMap}
                    labelBelow={row.labelBelow}
                    disabled={completed}
                    onPick={pickZone}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>

        <p className="mt-2 text-[11px] text-slate-500">
          {mapToEntries(surfaceMap).length} superfícies registrades. Llegenda:{' '}
          {TOOTH_STATES.map((s) => `${s.short} = ${s.label}`).join(' · ')}.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap gap-1">
          {DICTATION_CASES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => selectCase(c.id)}
              aria-pressed={c.id === caseId}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                c.id === caseId
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {c.title}
              {casePassed[c.id] ? ' ✓' : ''}
            </button>
          ))}
        </div>

        <blockquote className="mt-3 rounded-lg border-l-4 border-slate-300 bg-slate-50 p-3 text-xs italic text-slate-700">
          {currentCase.dictation}
        </blockquote>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={completed}
            onClick={() => void checkDictation()}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Comprova el dictat
          </button>
          {evaluation && (
            <p
              className={`text-[11px] font-semibold ${
                evaluation.passed ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {evaluation.passed
                ? `Dictat correcte (${evaluation.matched}/${evaluation.total}).`
                : `Puntuació ${evaluation.score} % (${evaluation.matched}/${evaluation.total}).`}
            </p>
          )}
        </div>

        {evaluation && !evaluation.passed && (
          <div className="mt-2 space-y-1 text-[11px] text-red-700">
            {evaluation.missing.map((m) => (
              <p key={`m-${m.tooth}-${m.surface}-${m.state}`}>
                Falta: dent {m.tooth}, {SURFACE_LABEL[m.surface]} → {STATE_LABEL[m.state]}.
              </p>
            ))}
            {evaluation.extra.map((e) => (
              <p key={`x-${e.tooth}-${e.surface}-${e.state}`}>
                Sobra: dent {e.tooth}, {SURFACE_LABEL[e.surface]} → {STATE_LABEL[e.state]}.
              </p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
