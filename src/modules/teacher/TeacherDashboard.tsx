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
import { CheckCircle, Download, FileUp, Map as MapIcon, Trash2, Undo2, Users } from 'lucide-react';
import { simulatorConfig } from '../../config/simulatorConfig';
import { db, type AliasNiaRow } from '../../lib/db';
import {
  buildAggregatedCsv,
  csvCell,
  mergePayloads,
  meanDurationMs,
  parseCsvLogs,
  parseCsvRows,
  parseExportJson,
  type ExportPayloadV1,
} from '../../lib/exportSchema';
import { gradableLogs, summarizeAttempts } from '../../lib/analytics';
import {
  clearImportedPayloads,
  readImportedPayloads,
  writeImportedPayloads,
} from '../../lib/teacherSessions';
import { computeEvidence } from '../../lib/evidence';
import { datedFilename, downloadText } from '../../lib/download';
import { DataSensitivityWarning } from '../../components/rgpd/DataSensitivityWarning';
import { PanicRgpdButton } from '../../components/rgpd/PanicRgpdButton';
import { teacherPinUsesFallback } from '../../lib/teacherSession';
import { TrustBadge } from '../../components/shared/TrustBadge';
import { ReferenceList } from '../../components/shared/ReferenceList';
import {
  addCustomCases,
  clearCustomCases,
  readCustomCases,
  removeCustomCase,
  subscribeCustomCases,
  unreviewCustomCase,
  type StoredCustomCases,
} from '../../lib/customCasesStore';
import { buildClassroomPack, parseCustomCasesJson } from '../../lib/customCasesSchema';
import { reviewCustomCase } from '../../lib/customCasesStore';
import { isHumanReviewed } from '../../lib/okfGovernance';

function formatMeanDuration(ms: number | null): string {
  if (ms === null) return '—';
  return `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
}

const TODAY_ISO = new Date().toISOString().slice(0, 10);

function sortAliasRows(rows: AliasNiaRow[]): AliasNiaRow[] {
  return rows.sort((a, b) => a.alias.localeCompare(b.alias));
}

function formatPct(value: number | null): string {
  if (value === null) return '—';
  return `${value.toFixed(1).replace('.', ',')} %`;
}

export const TeacherDashboard: FC = () => {
  const [rawPayloads, setRawPayloads] = useState<ExportPayloadV1[]>(() => readImportedPayloads());
  const [errors, setErrors] = useState<string[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [aliasMap, setAliasMap] = useState<AliasNiaRow[]>([]);
  const [aliasInput, setAliasInput] = useState('');
  const [niaInput, setNiaInput] = useState('');
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [customCases, setCustomCases] = useState<StoredCustomCases>(() => readCustomCases());
  const [customInput, setCustomInput] = useState('');
  const [customErrors, setCustomErrors] = useState<string[]>([]);
  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const [reviewer, setReviewer] = useState('');
  const [packTitle, setPackTitle] = useState(`${simulatorConfig.shortName} · paquet d’aula`);
  const [packReviewedOnly, setPackReviewedOnly] = useState(false);
  const [includeNiaCsv, setIncludeNiaCsv] = useState(false);
  const pinFallback = teacherPinUsesFallback();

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

  const merged = useMemo(() => mergePayloads(rawPayloads), [rawPayloads]);
  const payloads = merged.payloads;
  const collisions = merged.collisions;
  const allLogs = useMemo(() => payloads.flatMap((p) => p.logs), [payloads]);
  const evidence = useMemo(
    () => computeEvidence(allLogs, simulatorConfig.modules),
    [allLogs]
  );
  // Només intents avaluables: els esdeveniments de sistema no contaminen el temps mitjà.
  const meanMs = useMemo(() => meanDurationMs(gradableLogs(allLogs)), [allLogs]);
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
  const tagStats = useMemo(() => {
    const tags = [...new Set(allLogs.flatMap((l) => l.curriculumTags ?? []))].sort();
    return tags.map((tag) => {
      const tagLogs = allLogs.filter((l) => (l.curriculumTags ?? []).includes(tag));
      const stats = summarizeAttempts(tagLogs);
      return { tag, stats };
    });
  }, [allLogs]);

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;

    const incoming: ExportPayloadV1[] = [];
    const newErrors: string[] = [];
    const newWarnings: string[] = [];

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
        if (res.ok) {
          incoming.push(res.payload);
          for (const w of res.warnings) newWarnings.push(`${file.name}: ${w}`);
        } else {
          newErrors.push(`${file.name}: ${res.errors.join(' · ')}`);
        }
      }
    }

    setErrors(newErrors);
    setImportWarnings(newWarnings);
    if (incoming.length > 0) {
      setRawPayloads((prev) => {
        const next = [...prev, ...incoming];
        writeImportedPayloads(next);
        return next;
      });
    }
  };

  const handleExportCsv = () => {
    if (payloads.length === 0) return;
    const niaByAlias: Record<string, string> = {};
    for (const row of aliasMap) niaByAlias[row.alias.trim().toUpperCase()] = row.nia;
    downloadText(
      datedFilename('resum_classe', 'csv'),
      buildAggregatedCsv(
        payloads,
        new Date(),
        includeNiaCsv ? { niaByAlias, includeNia: true } : {}
      ),
      'text/csv;charset=utf-8'
    );
  };

  const clearView = () => {
    setRawPayloads([]);
    clearImportedPayloads();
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
    const text = await file.text();
    const rows = parseCsvRows(text, ';');

    const entries: AliasNiaRow[] = [];
    rows.forEach((row, i) => {
      if (i === 0 && /nia/i.test(row.join(' ')) && /alias/i.test(row.join(' '))) return;
      const nia = (row[0] ?? '').trim();
      const alias = (row[1] ?? '').trim().toUpperCase();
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
    // Totes les cel·les passen per csvCell (neutralitza fórmules CSV).
    const lines = [
      'NIA;ALIAS',
      ...aliasMap.map((r) => `${csvCell(r.nia)};${csvCell(r.alias)}`),
    ];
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
      `Importats ${res.bundle.aiAuditCases.length} casos personalitzats (només locals, pendents de revisió docent).`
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
  const customCount = customTrapCount + customAuditCount;
  const reviewedCount = [...customCases.trapCases, ...customCases.aiAuditCases].filter((c) =>
    isHumanReviewed(c.provenance)
  ).length;
  const pendingCount = customCount - reviewedCount;

  const markReviewed = (caseId: string) => {
    const next = reviewCustomCase(caseId, reviewer.trim() === '' ? 'docent' : reviewer);
    setCustomCases(next);
    setCustomMessage(`Cas «${caseId}» marcat com a validat docent.`);
  };

  const unmarkReviewed = (caseId: string) => {
    const next = unreviewCustomCase(caseId);
    setCustomCases(next);
    setCustomMessage(`Revisió retirada del cas «${caseId}»: torna a estar pendent de revisió docent.`);
  };

  const deleteCustomCase = (caseId: string) => {
    const next = removeCustomCase(caseId);
    setCustomCases(next);
    setCustomMessage(`Cas «${caseId}» esborrat dels casos personalitzats locals.`);
  };

  const exportClassroomPack = () => {
    const keep = (c: { provenance: Parameters<typeof isHumanReviewed>[0] }) =>
      !packReviewedOnly || isHumanReviewed(c.provenance);
    const selected = {
      trapCases: customCases.trapCases.filter(keep),
      aiAuditCases: customCases.aiAuditCases.filter(keep),
    };
    const selectedCount = selected.trapCases.length + selected.aiAuditCases.length;
    if (selectedCount === 0) {
      setCustomMessage(
        packReviewedOnly
          ? 'No hi ha cap cas revisat per incloure al paquet.'
          : 'No hi ha cap cas personalitzat per incloure al paquet.'
      );
      return;
    }
    const pack = buildClassroomPack(selected, {
      title: packTitle.trim() || `${simulatorConfig.shortName} · paquet d’aula`,
      cycleLabel: `${simulatorConfig.cycle} (${simulatorConfig.cycleCode})`,
    });
    downloadText(
      datedFilename(`paquet-aula_${pack.packId}`, 'json'),
      JSON.stringify(pack, null, 2),
      'application/json'
    );
    const pending = [...selected.trapCases, ...selected.aiAuditCases].filter(
      (c) => !isHumanReviewed(c.provenance)
    ).length;
    setCustomMessage(
      pending > 0
        ? `Paquet exportat amb ${selectedCount} casos (${pending === 1 ? '1 cas pendent' : `${pending} casos pendents`} de revisió docent: al paquet hi constaran com a pendents).`
        : `Paquet exportat amb ${selectedCount} casos revisats.`
    );
  };

  return (
    <section className="space-y-4" data-teacher-dashboard>
      {pinFallback && (
        <div
          role="alert"
          className="rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-xs font-bold text-amber-900"
        >
          ⚠️ PIN d’exemple actiu ({simulatorConfig.defaultTeacherPinFallback}): configura{' '}
          <code>VITE_TEACHER_PIN</code> abans d’usar-lo amb alumnat.
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              Panell de control docent
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">
              {payloads.length > 0
                ? `${payloads.length} alumnes · ${allLogs.length} accions`
                : 'Importa els JSON/CSV de l’alumnat per veure les mètriques de classe'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PanicRgpdButton
              variant="global"
              className="flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            />
            {payloads.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download size={12} aria-hidden="true" />
                Exporta el CSV agregat
              </button>
            )}
            {payloads.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
              >
                <Trash2 size={12} aria-hidden="true" />
                Netejar dades importades
              </button>
            )}
            {confirmClear && (
              <span className="flex items-center gap-1 text-xs font-bold text-red-700">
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
          <DataSensitivityWarning extra="Els fitxers importats es guarden a sessionStorage d’aquesta pestanya i no surten cap enlloc. En equips compartits, fes servir un perfil de navegador per alumne." />
        </div>

        {payloads.length > 0 && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeNiaCsv}
              onChange={(e) => setIncludeNiaCsv(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Incloure columna NIA del mapa local — <strong>dada personal identificativa</strong>{' '}
              (per defecte el CSV surt sense NIA).
            </span>
          </label>
        )}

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
          <div role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-xs text-red-700">
            <p className="font-bold">Fitxers amb errors de validació:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {importWarnings.length > 0 && (
          <div
            role="status"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
          >
            <p className="font-bold">Avisos en els codis d’alumne importats:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {importWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {collisions.length > 0 && (
          <div
            role="alert"
            data-testid="collision-warning"
            className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900"
          >
            <p className="font-bold">
              Avís de col·lisió: s’han fusionat sessions del mateix codi (no s’ha descartat cap
              fitxer).
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {collisions.map((c) => (
                <li key={c.studentId}>
                  <span className="font-semibold">{c.studentId}</span>: {c.sources.length} fitxers
                  d’origen ({c.sources.join(', ')}) · {c.addedLogs} logs afegits.
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {payloads.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1 text-xs uppercase tracking-wide text-slate-600">
                <Users size={12} aria-hidden="true" /> Alumnes
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{payloads.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Accions</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {evidence.totalActions}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Precisió</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {formatPct(evidence.accuracyPct)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600">Temps mitjà</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {formatMeanDuration(meanMs)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Accions per mòdul
            </h3>
            {chartData.length === 0 ? (
              <p className="text-xs text-slate-600">No hi ha accions per representar.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="accions" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="errors" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {tagStats.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4" data-testid="tag-breakdown">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            Desglossament per OT / crèdit
          </h3>
          <ul className="space-y-1.5 text-xs">
            {tagStats.map(({ tag, stats }) => (
              <li
                key={tag}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-1.5"
              >
                <span className="font-bold text-slate-700">{tag}</span>
                <span className="text-slate-600">
                  {stats.gradedAttempts} intents · {stats.gradedErrors} errors ·{' '}
                  {stats.gradedAttempts === 0
                    ? '—'
                    : `${(stats.accuracyPct ?? 0).toFixed(1).replace('.', ',')} %`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {reflections.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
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
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <MapIcon size={13} aria-hidden="true" />
          Mapa opcional àlies↔NIA (només local del docent)
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Serveix per relacionar el codi d’aula amb el Número d’Identificació de l’Alumne (NIA) sense identificar l’alumne pel nom
          als payloads. Es desa només en aquest navegador i no s’inclou mai a l’exportació de
          l’alumnat. <strong>No hi escriguis DNI ni cap dada identificativa en clar.</strong>
        </p>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <form onSubmit={addAliasEntry} className="flex flex-wrap items-end gap-2">
            <div>
              <label
                htmlFor="alias-input"
                className="block text-xs font-semibold text-slate-600"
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
              <label htmlFor="nia-input" className="block text-xs font-semibold text-slate-600">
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
          <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
            {aliasError}
          </p>
        )}

        {aliasMap.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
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
                        className="rounded p-1 text-slate-600 hover:bg-red-50 hover:text-red-600"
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
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Casos personalitzats (només locals)
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-slate-600">
          Importa un fitxer .json o enganxa el JSON generat amb el{' '}
          <code>docs/PAQUET_LLM_CASOS.md</code>. Els casos (Trap Cases i «Audita la IA») es desen només en aquest navegador i
          arriben com a <strong>pendents de revisió docent</strong> fins que el docent clica
          <strong>«He revisat aquest cas»</strong> després de revisar-ne el detall complet.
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
          {customCount > 0 && (
            <button
              type="button"
              onClick={wipeCustomCases}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 size={12} aria-hidden="true" />
              Esborra els casos personalitzats ({customCount})
            </button>
          )}
        </div>

        <label htmlFor="custom-json" className="mt-3 block text-xs font-semibold text-slate-600">
          O enganxa el JSON aquí
        </label>
        <textarea
          id="custom-json"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          rows={4}
          placeholder='{ "cases": [ { "kind": "ai-audit", … } ] }'
          className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-xs focus:border-blue-600 focus:outline-none"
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
          <div role="alert" className="mt-2 rounded-md bg-red-50 p-3 text-xs text-red-700">
            <p className="font-bold">JSON no vàlid:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {customErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {customMessage && (
          <p role="status" className="mt-2 text-xs font-semibold text-emerald-700">
            {customMessage}
          </p>
        )}

        {customCount > 0 && (
          <ul className="mt-3 space-y-1.5">
            {[
              ...customCases.trapCases.map((c) => ({ kindLabel: `Trap Cases · Crèdit ${c.credit}`, case: c })),
              ...customCases.aiAuditCases.map((c) => ({ kindLabel: `Audita la IA · Crèdit ${c.credit}`, case: c })),
            ].map(({ kindLabel, case: c }) => (
              <li
                key={`custom-${c.id}`}
                className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <details className="group">
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold text-slate-800">{c.title}</span>{' '}
                      <span className="text-xs text-slate-600">· {kindLabel} · {c.id}</span>
                    </span>
                    <TrustBadge provenance={c.provenance} todayIso={TODAY_ISO} />
                  </summary>
                  <div className="mt-2 space-y-2 border-t border-slate-200 pt-2 text-xs leading-relaxed text-slate-600">
                    <p>
                      <strong className="text-slate-700">Escenari:</strong> {c.scenario}
                    </p>
                    {'options' in c ? (
                      <ul className="space-y-1.5">
                        {c.options.map((opt, i) => (
                          <li
                            key={opt}
                            className={`rounded border p-1.5 ${
                              i === c.correctIndex
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <p className="font-semibold">
                              {i === c.correctIndex ? '✓ Correcta' : `Opció ${i + 1}`}
                              {c.isRedLine ? ' · Línia Vermella' : ''}: {opt}
                            </p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <ul className="space-y-1.5">
                        {c.statements.map((st) => (
                          <li
                            key={st.id}
                            className={`rounded border p-1.5 ${
                              st.isFalse
                                ? 'border-red-200 bg-red-50 text-red-900'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <p className="font-semibold">
                              {st.isFalse ? '✗ Falsa' : '✓ Certa'}
                              {st.critical ? ' · error crític' : ''}: {st.text}
                            </p>
                            <p className="mt-0.5 text-slate-600">{st.explanation}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p>
                      <strong className="text-slate-700">Explicació:</strong> {c.explanation}
                    </p>
                    <div>
                      <ReferenceList references={c.references} title="Fonts del cas" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!isHumanReviewed(c.provenance) && (
                        <button
                          type="button"
                          onClick={() => markReviewed(c.id)}
                          className="flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle size={11} aria-hidden="true" />
                          He revisat aquest cas
                        </button>
                      )}
                      {isHumanReviewed(c.provenance) && (
                        <button
                          type="button"
                          onClick={() => unmarkReviewed(c.id)}
                          className="flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <Undo2 size={11} aria-hidden="true" />
                          Retirar revisió
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteCustomCase(c.id)}
                        className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={11} aria-hidden="true" />
                        Esborrar cas
                      </button>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}

        {customCount > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Circuit Docent → Alumne · Paquet d’aula
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              1) Marca com a revisats els casos que vulguis publicar · 2) Exporta el paquet · 3)
              L’alumnat el carrega des de la pantalla d’activitats (sense PIN docent).
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-xs font-semibold text-slate-600">
                Identificador o inicials del revisor (opcional)
                <input
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                  placeholder="docent"
                  maxLength={40}
                  className="mt-0.5 block w-40 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Títol del paquet
                <input
                  value={packTitle}
                  onChange={(e) => setPackTitle(e.target.value)}
                  maxLength={140}
                  className="mt-0.5 block w-64 rounded-md border border-slate-300 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
                />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
                <input
                  type="checkbox"
                  checked={packReviewedOnly}
                  onChange={(e) => setPackReviewedOnly(e.target.checked)}
                />
                Només els casos revisats ({reviewedCount})
              </label>
              <button
                type="button"
                onClick={exportClassroomPack}
                className="flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
              >
                <Download size={12} aria-hidden="true" />
                Exportar paquet d’aula (.json)
              </button>
              {pendingCount > 0 && !packReviewedOnly && (
                <span className="text-xs font-semibold text-amber-700" role="status">
                  Avís: {pendingCount === 1 ? '1 cas pendent' : `${pendingCount} casos pendents`} de revisió docent dins el paquet.
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default TeacherDashboard;
