/**
 * StudentDebrief.tsx — resum real d'evidències de l'alumne, reflexió
 * metacognitiva i exportació pseudonimitzada (JSON v1: només codi/àlies).
 */

import { useEffect, useMemo, useState, type FC } from 'react';
import { Download, Target, CheckCircle, Clock } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type LogRow } from '../../lib/db';
import { computeEvidence } from '../../lib/evidence';
import { getBadgeStatuses } from '../../lib/badges';
import { createExportPayload } from '../../lib/exportSchema';
import { REFLECTION_MAX_LENGTH, readReflection, writeReflection } from '../../lib/reflection';
import { datedFilename, downloadText } from '../../lib/download';
import { useAuthStore } from '../../store/useAuthStore';
import { DataSensitivityWarning } from '../rgpd/DataSensitivityWarning';

function formatDuration(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

export const StudentDebrief: FC = () => {
  const studentId = useAuthStore((s) => s.studentId);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [reflection, setReflection] = useState(() => readReflection(studentId));
  const [exported, setExported] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    db.actionLogs
      .where('studentId')
      .equals(studentId)
      .toArray()
      .then((rows) => {
        if (!cancelled) setLogs(rows);
      })
      .catch(() => {
        if (!cancelled) setLogs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  const evidence = useMemo(
    () => computeEvidence(logs, simulatorConfig.modules),
    [logs]
  );

  const badges = useMemo(
    () =>
      getBadgeStatuses({
        evidence,
        logs,
        hasReflection: reflection.trim().length > 0,
      }),
    [evidence, logs, reflection]
  );

  const course = simulatorConfig.cycleCode;

  const handleReflection = (value: string) => {
    const clean = value.slice(0, REFLECTION_MAX_LENGTH);
    setReflection(clean);
    writeReflection(studentId, clean);
    setExported(null);
  };

  const handleExport = () => {
    const payload = createExportPayload({
      studentId,
      course,
      reflection,
      logs: logs.map((row) => ({
        studentId: row.studentId,
        moduleId: row.moduleId,
        action: row.action,
        timestamp: row.timestamp,
        ...(row.isError !== undefined ? { isError: row.isError } : {}),
        ...(row.durationMs !== undefined ? { durationMs: row.durationMs } : {}),
        ...(row.details !== undefined ? { details: row.details } : {}),
        ...(row.eventType !== undefined ? { eventType: row.eventType } : {}),
        ...(row.isRetry !== undefined ? { isRetry: row.isRetry } : {}),
        ...(row.caseId !== undefined ? { caseId: row.caseId } : {}),
        ...(row.curriculumTags !== undefined ? { curriculumTags: row.curriculumTags } : {}),
        ...(row.origin !== undefined ? { origin: row.origin } : {}),
      })),
      anonymized: true,
    });
    downloadText(
      datedFilename(`simulacio_${payload.studentId}`, 'json'),
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    setExported(`Exportat ${payload.logs.length} registres pseudonimitzats (només codi/àlies ${payload.studentId}).`);
  };

  return (
    <section className="space-y-4">
      <DataSensitivityWarning />
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Resum d’evidències</h2>

        {evidence.totalActions === 0 ? (
          <p className="text-xs text-slate-600">
            Encara no hi ha accions registrades per al codi {studentId || '—'}. Fes l’activitat
            d’exemple i torna aquí.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Accions</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{evidence.totalActions}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Errors</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{evidence.totalErrors}</p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Precisió</p>
                <p className="mt-1 text-lg font-bold text-emerald-700">
                  {evidence.accuracyPct === null
                    ? '—'
                    : `${evidence.accuracyPct.toFixed(1).replace('.', ',')} %`}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs uppercase tracking-wide text-slate-600">Temps mitjà</p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatDuration(evidence.meanDurationMs)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-1.5">
              <h3 className="text-xs font-semibold text-slate-600">Per mòdul</h3>
              {evidence.modules.map((mod) => (
                <div
                  key={mod.moduleId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-700">{mod.label}</span>
                  <span className="text-slate-600">
                    {mod.gradedAttempts} intents · {mod.errors} errors
                    {mod.retries > 0 ? ` · ${mod.retries} reintents` : ''} ·{' '}
                    <Clock size={11} className="inline" aria-hidden="true" />{' '}
                    {formatDuration(mod.meanDurationMs)}
                  </span>
                  {mod.completed ? (
                    <span className="flex items-center gap-1 font-semibold text-emerald-700">
                      <CheckCircle size={12} aria-hidden="true" /> completat
                    </span>
                  ) : (
                    <span className="text-amber-700">en curs</span>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4">
              <h3 className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Target size={13} aria-hidden="true" /> Insígnies formatives
              </h3>
              <ul className="flex flex-wrap gap-2">
                {badges.map((badge) => (
                  <li
                    key={badge.id}
                    title={badge.description}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      badge.unlocked
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    <span aria-hidden="true">{badge.icon}</span> {badge.title}
                    {!badge.unlocked && ' · bloquejada'}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <label htmlFor="reflection" className="block text-sm font-semibold text-slate-700">
          Reflexió metacognitiva
        </label>
        <p className="mt-1 text-xs text-slate-600">
          Què has après, què t’ha costat i què faries diferent? Es desa només en aquest navegador.
        </p>
        <textarea
          id="reflection"
          value={reflection}
          onChange={(e) => handleReflection(e.target.value)}
          rows={5}
          maxLength={REFLECTION_MAX_LENGTH}
          placeholder="Escriu aquí la teva reflexió (màx. 1.000 caràcters)…"
          className="mt-2 w-full rounded-md border border-slate-300 p-3 text-sm focus:border-blue-600 focus:outline-none"
        />
        <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
          <span>
            {reflection.length} / {REFLECTION_MAX_LENGTH} caràcters
          </span>
          <span>Pseudonimitzada: no hi posis el nom ni el DNI</span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
          >
            <Download size={13} aria-hidden="true" />
            Exporta el JSON pseudonimitzat (codi/àlies)
          </button>
          {exported && (
            <p role="status" className="text-xs font-semibold text-emerald-700">
              {exported}
            </p>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-600">
          L’exportació només inclou el codi/àlies, les accions i la reflexió (schemaVersion 1).
        </p>
      </div>
    </section>
  );
};

export default StudentDebrief;
