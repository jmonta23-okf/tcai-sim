/**
 * ClassroomPackLoader.tsx — càrrega i neteja del «Paquet de l'aula (.json)»
 * per part de l'alumnat, sense PIN docent. El paquet es valida amb zod, es
 * desa al navegador i alimenta les estacions 6 (Trap Cases) i 7 (Audita la IA).
 */

import { useEffect, useState, type ChangeEvent } from 'react';
import { Info, Trash2, Upload } from 'lucide-react';
import {
  clearClassroomPack,
  readClassroomPack,
  subscribeClassroomPack,
  writeClassroomPack,
  type StoredClassroomPack,
} from '../../lib/classroomPackStore';
import { parseClassroomPackJson } from '../../lib/customCasesSchema';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function ClassroomPackLoader() {
  const [pack, setPack] = useState<StoredClassroomPack | null>(() => readClassroomPack());
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeClassroomPack(() => setPack(readClassroomPack()));
    return unsubscribe;
  }, []);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseClassroomPackJson(text, TODAY_ISO);
      if (!res.ok) {
        setErrors(res.errors);
        setMessage(null);
        return;
      }
      const stored: StoredClassroomPack = {
        packId: res.pack.packId,
        title: res.pack.title,
        cycleLabel: res.pack.cycleLabel,
        createdAt: res.pack.createdAt,
        trapCases: res.pack.trapCases,
        aiAuditCases: res.pack.aiAuditCases,
      };
      writeClassroomPack(stored);
      setPack(stored);
      setErrors([]);
      const total = res.pack.trapCases.length + res.pack.aiAuditCases.length;
      setMessage(
        `Paquet «${res.pack.title}» carregat: ${total} casos (${res.pack.reviewedCount} validats pel docent, ${res.pack.pendingCount} pendents de revisió).${res.pack.warnings.length > 0 ? ` ${res.pack.warnings.join(' ')}` : ''}`
      );
    } catch {
      setErrors(['No s’ha pogut llegir el fitxer.']);
      setMessage(null);
    }
  };

  const remove = () => {
    clearClassroomPack();
    setPack(null);
    setErrors([]);
    setMessage('Paquet de l’aula tret d’aquest navegador.');
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Paquet de l’aula
          </h3>
          <p className="mt-0.5 flex items-start gap-1.5 text-[11px] text-slate-500">
            <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Si el teu docent t’ha compartit un fitxer de casos (.json), carrega’l aquí: no cal cap
              contrasenya. Els casos s’afegeixen a l’estació amb l’etiqueta del paquet.
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
            <Upload size={12} aria-hidden="true" />
            Carregar paquet de l’aula (.json)
            <input
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => void handleFile(e)}
            />
          </label>
          {pack && (
            <button
              type="button"
              onClick={remove}
              className="flex items-center gap-1 rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100"
            >
              <Trash2 size={12} aria-hidden="true" /> Neteja el paquet carregat
            </button>
          )}
        </div>
      </div>
      {pack && (
        <p className="mt-2 text-[11px] font-semibold text-slate-600" role="status">
          Paquet actiu: {pack.title} · {pack.trapCases.length + pack.aiAuditCases.length} casos
          {pack.cycleLabel ? ` · ${pack.cycleLabel}` : ''}
        </p>
      )}
      {errors.length > 0 && (
        <div role="alert" className="mt-2 rounded-md bg-red-50 p-2 text-[11px] text-red-700">
          <p className="font-bold">Paquet no vàlid:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}
      {message && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-600" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
