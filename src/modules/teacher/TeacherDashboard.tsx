/**
 * TeacherDashboard.tsx — panell de control docent.
 *
 * · Importador múltiple .json/.csv amb validació zod i deduplicació per codi.
 * · KPIs reals de classe (el temps mitjà només es calcula amb `durationMs`).
 * · Gràfica Recharts per mòdul, reflexions en `<details>` i exportació CSV.
 * · Mapa OPCIONAL àlies↔NIA, només local del docent (CSV SAGA `NIA;ALIAS` o
 *   edició manual): no s'exporta mai amb els payloads de l'alumnat.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FC,
  type FormEvent,
} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileUp, Map as MapIcon, Trash2, Users } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type AliasNiaRow } from '../../lib/db';
import {
  buildAggregatedCsv,
  dedupePayloads,
  meanDurationMs,
  parseCsvLogs,
  parseExportJson,
  type ExportPayloadV1,
} from '../../lib/exportSchema';
import { computeEvidence } from '../../lib/evidence';
import { datedFilename, downloadText } from '../../lib/download';
import { DataSensitivityWarning } from '../../components/rgpd/DataSensitivityWarning';
import { TrustBadge } from '../../components/shared/TrustBadge';
import {
  addCustomCases,
  clearCustomCases,
  readCustomCases,
  subscribeCustomCases,
  type StoredCustomCases,
} from '../../lib/customCasesStore';
import { parseCustomCasesJson } from '../../lib/customCasesSchema';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function formatMeanDuration(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

function sortAliasRows(rows: AliasNiaRow[]): AliasNiaRow[] {
  return rows.sort((a, b) => a.alias.localeCompare(b.alias));
}

function formatPct(value: number | null): string {
  if (value === null) return '—';
  return `${value.toFixed(1).replace('.', ',')} %`;
}

export const TeacherDashboard: FC = () => {
  const [payloads, setPayloads] = useState<ExportPayloadV1[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [aliasMap, setAliasMap] = useState<AliasNiaRow[]>([]);
  const [aliasInput, setAliasInput] = useState('');
  const [niaInput, setNiaInput] = useState('');
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [customCases, setCustomCases] = useState<StoredCustomCases>(() => readCustomCases());
  const [customInput, setCustomInput] = useState('');
  const [customErrors, setCustomErrors] = useState<string[]>([]);
  const [customMessage, setCustomMessage] = useState<string | null>(null);

  const loadAliasMap = useCallback(async () => {
    try {
      const rows = await db.aliasToNiaMap.toArray();
      setAliasMap(sortAliasRows(rows));
    } catch {
      setAliasMap([]);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeCustomCases(() => {
      setCustomCases(readCustomCases());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let cancelled = false;
    db.aliasToNiaMap
      .toArray()
      .then((rows) => {
        if (!cancelled) setAliasMap(sortAliasRows(rows));
      })
      .catch(() => {
        if (!cancelled) setAliasMap([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allLogs = useMemo(() => payloads.flatMap((p) => p.logs), [payloads]);
  const evidence = useMemo(
    () => computeEvidence(allLogs, simulatorConfig.modules),
    [allLogs]
  );
  const meanMs = useMemo(() => meanDurationMs(allLogs), [allLogs]);
  const chartData = useMemo(
    () =>
      evidence.modules
        .filter((m) => m.actions > 0)
        .map((m) => ({ name: m.label, accions: m.actions, errors: m.errors })),
    [evidence]
  );
  const reflections = useMemo(
    () => payloads.filter((p) => (p.reflection ?? '').trim().length > 0),
    [payloads]
  );

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    const incoming: ExportPayloadV1[] = [];
    const newErrors: string[] = [];

    for (const file of files) {
      let text: string;
      try {
        text = await file.text();
      } catch {
        newErrors.push(`${file.name}: no s’ha pogut llegir el fitxer.`);
        continue;
      }
      if (file.name.toLowerCase().endsWith('.csv')) {
        const res = parseCsvLogs(text);
        if (res.ok) incoming.push(...res.payloads);
        else newErrors.push(`${file.name}: ${res.errors.join(' · ')}`);
      } else {
        const res = parseExportJson(text);
        if (res.ok) incoming.push(res.payload);
        else newErrors.push(`${file.name}: ${res.errors.join(' · ')}`);
      }
    }

    setErrors(newErrors);
    if (incoming.length > 0) {
      setPayloads((prev) => dedupePayloads([...prev, ...incoming]));
    }
  };

  const handleExportCsv = () => {
    if (payloads.length === 0) return;
    downloadText(
      datedFilename('resum_classe', 'csv'),
      buildAggregatedCsv(payloads),
      'text/csv;charset=utf-8'
    );
  };

  const clearView = () => {
    setPayloads([]);
    setErrors([]);
    setConfirmClear(false);
  };

  const addAliasEntry = async (e: FormEvent) => {
    e.preventDefault();
    const alias = aliasInput.trim().toUpperCase();
    const nia = niaInput.trim();
    if (alias.length < 2) {
      setAliasError('L’àlies ha de tenir com a mínim 2 caràcters.');
      return;
    }
    if (nia.length === 0) {
      setAliasError('Cal informar el NIA.');
      return;
    }
    await db.aliasToNiaMap.put({ alias, nia, updatedAt: new Date().toISOString() });
    setAliasInput('');
    setNiaInput('');
    setAliasError(null);
    await loadAliasMap();
  };

  const removeAliasEntry = async (alias: string) => {
    await db.aliasToNiaMap.delete(alias);
    await loadAliasMap();
  };

  const handleSagaCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const rows = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const entries: AliasNiaRow[] = [];
    rows.forEach((row, i) => {
      if (i === 0 && /nia/i.test(row) && /alias/i.test(row)) return;
      const [niaRaw, aliasRaw] = row.split(';');
      const nia = (niaRaw ?? '').trim();
      const alias = (aliasRaw ?? '').trim().toUpperCase();
      if (nia.length > 0 && alias.length >= 2) {
        entries.push({ alias, nia, updatedAt: new Date().toISOString() });
      }
    });

    if (entries.length === 0) {
      setAliasError('El CSV SAGA no té cap fila vàlida amb el format NIA;ALIAS.');
      return;
    }
    await db.aliasToNiaMap.bulkPut(entries);
    setAliasError(null);
    await loadAliasMap();
  };

  const exportAliasMap = () => {
    if (aliasMap.length === 0) return;
    const lines = ['NIA;ALIAS', ...aliasMap.map((r) => `${r.nia};${r.alias}`)];
    downloadText(
      datedFilename('mapa_alias_nia', 'csv'),
      `\uFEFF${lines.join('\r\n')}\r\n`,
      'text/csv;charset=utf-8'
    );
  };


  const importCustomJson = (text: string) => {
    const res = parseCustomCasesJson(text, TODAY_ISO);
    if (!res.ok) {
      setCustomErrors(res.errors);
      setCustomMessage(null);
      return;
    }
    const next = addCustomCases(res.bundle);
    setCustomCases(next);
    setCustomErrors([]);
    setCustomMessage(
      `Importats ${res.bundle.trapCases.length + res.bundle.aiAuditCases.length} casos personalitzats (només locals, pendents de revisió docent).`
    );
    setCustomInput('');
  };

  const handleCustomFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      importCustomJson(text);
    } catch {
      setCustomErrors(['No s’ha pogut llegir el fitxer.']);
      setCustomMessage(null);
    }
  };

  const wipeCustomCases = () => {
    clearCustomCases();
    setCustomCases(readCustomCases());
    setCustomErrors([]);
    setCustomMessage('Casos personalitzats locals esborrats.');
  };

  const customTrapCount = customCases.trapCases.length;
  const customAuditCount = customCases.aiAuditCases.length;

  return (    <section className="space-y-4" data-teacher-dashboard>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              Panell de control docent
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {payloads.length > 0
                ? `${payloads.length} alumnes · ${allLogs.length} accions`
                : 'Importa els JSON/CSV de l’alumnat per veure les mètriques de classe'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {payloads.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download size={12} aria-hidden="true" />
                Exporta el CSV agregat
              </button>
            )}
            {payloads.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 size={12} aria-hidden="true" />
                Buidar la vista
              </button>
            )}
            {confirmClear && (
              <span className="flex items-center gap-1 text-[11px] font-bold text-red-700">
                Segur?
                <button
                  type="button"
                  onClick={clearView}
                  className="rounded bg-red-600 px-2 py-1 text-white hover:bg-red-700"
                >
                  Sí, buida
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded border border-slate-300 px-2 py-1 text-slate-600"
                >
                  No
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <DataSensitivityWarning extra="Els fitxers importats es queden en memòria d’aquest navegador i no surten cap enlloc." />
        </div>

        <label
          htmlFor="teacher-files"
          className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-xs font-semibold text-slate-600 hover:border-blue-400 hover:bg-blue-50"
        >
          <FileUp size={16} aria-hidden="true" />
          Selecciona fitxers .json (un per alumne) i/o .csv d’accions
          <input
            id="teacher-files"
            type="file"
            accept=".json,.csv,application/json,text/csv"
            multiple
            className="sr-only"
            onChange={handleFiles}
          />
        </label>

        {errors.length > 0 && (
          <div role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-[11px] text-red-700">
            <p className="font-bold">Fitxers amb errors de validació:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {payloads.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500">
                <Users size={12} aria-hidden="true" /> Alumnes
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{payloads.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wide text-slate-500">Accions</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {evidence.totalActions}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wide text-slate-500">Precisió</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {formatPct(evidence.accuracyPct)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] uppercase tracking-wide text-slate-500">Temps mitjà</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {formatMeanDuration(meanMs)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Accions per mòdul
            </h3>
            {chartData.length === 0 ? (
              <p className="text-xs text-slate-500">No hi ha accions per representar.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="accions" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="errors" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {reflections.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Reflexions lliurades ({reflections.length})
              </h3>
              <div className="space-y-2">
                {reflections.map((p) => (
                  <details
                    key={p.studentId}
                    className="rounded border border-slate-200 p-2 text-xs"
                  >
                    <summary className="cursor-pointer font-semibold text-slate-700">
                      Reflexió de {p.studentId} — per a revisió docent humana
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-600">
                      {p.reflection}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          <MapIcon size={13} aria-hidden="true" />
          Mapa opcional àlies↔NIA (només local del docent)
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Serveix per relacionar el codi d’aula amb el número intern (NIA) sense desanonimitzar
          els payloads. Es desa només en aquest navegador i no s’inclou mai a l’exportació de
          l’alumnat. <strong>No hi escriguis DNI ni cap dada identificativa en clar.</strong>
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <form onSubmit={addAliasEntry} className="flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor="alias-input"
                className="block text-[11px] font-semibold text-slate-600"
              >
                Àlies
              </label>
              <input
                id="alias-input"
                value={aliasInput}
                onChange={(e) => setAliasInput(e.target.value)}
                placeholder="A01"
                maxLength={20}
                autoComplete="off"
                className="w-28 rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="nia-input" className="block text-[11px] font-semibold text-slate-600">
                NIA
              </label>
              <input
                id="nia-input"
                value={niaInput}
                onChange={(e) => setNiaInput(e.target.value)}
                placeholder="Codi intern"
                maxLength={20}
                autoComplete="off"
                className="w-32 rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              Afegir
            </button>
          </form>

          <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            Importa CSV SAGA (NIA;ALIAS)
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={handleSagaCsv}
            />
          </label>

          {aliasMap.length > 0 && (
            <button
              type="button"
              onClick={exportAliasMap}
              className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Download size={12} aria-hidden="true" />
              Exporta el mapa (CSV)
            </button>
          )}
        </div>

        {aliasError && (
          <p role="alert" className="mt-2 text-[11px] font-semibold text-red-700">
            {aliasError}
          </p>
        )}

        {aliasMap.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    Àlies
                  </th>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    NIA
                  </th>
                  <th scope="col" className="px-2 py-1.5 font-semibold">
                    Acció
                  </th>
                </tr>
              </thead>
              <tbody>
                {aliasMap.map((row) => (
                  <tr key={row.alias} className="border-t border-slate-100">
                    <td className="px-2 py-1.5 font-mono">{row.alias}</td>
                    <td className="px-2 py-1.5 font-mono">{row.nia}</td>
                    <td className="px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => removeAliasEntry(row.alias)}
                        aria-label={`Esborrar el mapa de ${row.alias}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Casos personalitzats (només locals)
        </h3>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Importa un fitxer .json o enganxa el JSON generat amb el{' '}
          <code>docs/PAQUET_LLM_CASOS.md</code>. Els casos es desen només en aquest navegador i
          queden marcats com a <strong>pendents de revisió docent</strong> abans d’usar-se a examen
          (mai no es marquen com a validats per una persona).
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            Importa un .json de casos
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => void handleCustomFile(e)}
            />
          </label>
          {customTrapCount + customAuditCount > 0 && (
            <button
              type="button"
              onClick={wipeCustomCases}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 size={12} aria-hidden="true" />
              Esborra els casos personalitzats ({customTrapCount + customAuditCount})
            </button>
          )}
        </div>

        <label htmlFor="custom-json" className="mt-3 block text-[11px] font-semibold text-slate-600">
          O enganxa el JSON aquí
        </label>
        <textarea
          id="custom-json"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          rows={4}
          placeholder='{ "cases": [ { "kind": "trap-case", … } ] }'
          className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-[11px] focus:border-blue-600 focus:outline-none"
        />
        <div className="mt-2">
          <button
            type="button"
            disabled={customInput.trim() === ''}
            onClick={() => importCustomJson(customInput)}
            className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Valida i importa
          </button>
        </div>

        {customErrors.length > 0 && (
          <div role="alert" className="mt-2 rounded-md bg-red-50 p-3 text-[11px] text-red-700">
            <p className="font-bold">JSON no vàlid:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {customErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {customMessage && (
          <p role="status" className="mt-2 text-[11px] font-semibold text-emerald-700">
            {customMessage}
          </p>
        )}

        {customTrapCount + customAuditCount > 0 && (
          <ul className="mt-3 space-y-1.5">
            {customCases.trapCases.map((c) => (
              <li
                key={`trap-${c.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <span>
                  <span className="font-semibold text-slate-800">{c.title}</span>{' '}
                  <span className="text-[10px] text-slate-400">
                    · Trap Case · {c.id}
                  </span>
                </span>
                <TrustBadge provenance={c.provenance} todayIso={TODAY_ISO} />
              </li>
            ))}
            {customCases.aiAuditCases.map((c) => (
              <li
                key={`audit-${c.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <span>
                  <span className="font-semibold text-slate-800">{c.title}</span>{' '}
                  <span className="text-[10px] text-slate-400">
                    · Audita la IA · {c.id}
                  </span>
                </span>
                <TrustBadge provenance={c.provenance} todayIso={TODAY_ISO} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default TeacherDashboard;
