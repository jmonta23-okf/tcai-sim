// ═══ BOTÓ «PÀNIC RGPD» — ESBORRAT EN 2 PASSOS ═══
// Diàleg accessible (role="dialog", aria-modal, Escape) amb confirmació en dos
// passos: primer es mostra què s'esborrarà i després cal escriure ESBORRAR.

import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { RotateCcw, ShieldAlert, Trash2, X } from 'lucide-react';
import { executePanicRgpd } from '../../lib/panicRgpd';

export const PANIC_CONFIRM_WORD = 'ESBORRAR';

interface PanicRgpdButtonProps {
  label?: string;
  className?: string;
}

export const PanicRgpdButton: FC<PanicRgpdButtonProps> = ({
  label = 'Pànic RGPD (esborra dades)',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [text, setText] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const close = useCallback(() => {
    if (working) return;
    setOpen(false);
    setStep(1);
    setText('');
    setError('');
  }, [working]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, close]);

  useEffect(() => {
    if (open && step === 2) inputRef.current?.focus();
  }, [open, step]);

  const confirmationValid = text.trim() === PANIC_CONFIRM_WORD;

  const execute = async () => {
    if (!confirmationValid) return;
    setWorking(true);
    setError('');
    try {
      const report = await executePanicRgpd();
      if (report.errors.length > 0) {
        console.warn('Pànic RGPD amb avisos:', report.errors);
      }
      setWorking(false);
      window.location.replace('/');
    } catch (e) {
      setWorking(false);
      setError('No s’ha pogut completar l’esborrat: ' + (e as Error).message);
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <RotateCcw size={12} className="inline mr-1" aria-hidden="true" />
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="panic-title"
            aria-describedby="panic-desc"
            className="bg-white rounded-xl shadow-2xl max-w-md w-full text-slate-800 overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-200 bg-red-50">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-red-600 shrink-0" aria-hidden="true" />
                <h3 id="panic-title" className="font-extrabold text-sm text-red-800">
                  Esborrar totes les dades locals
                </h3>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="Tancar el diàleg"
                className="text-slate-500 hover:text-slate-800 rounded p-1"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {step === 1 && (
              <div className="p-4 space-y-3 text-xs">
                <p id="panic-desc" className="font-semibold text-slate-700">
                  S’esborrarà de manera irreversible:
                </p>
                <ul className="space-y-1.5 text-slate-600 font-medium list-disc pl-5">
                  <li>La base de dades local (IndexedDB): accions, evidències i progrés.</li>
                  <li>
                    El <strong>localStorage</strong>: el codi o àlies d’alumne i les reflexions.
                  </li>
                  <li>
                    El <strong>sessionStorage</strong>: inclosa la sessió docent oberta.
                  </li>
                  <li>
                    Les <strong>cachés del Service Worker</strong> (PWA): caldrà recarregar
                    l’aplicació.
                  </li>
                </ul>
                <p className="text-[11px] text-slate-500">
                  Aquesta acció no es pot desfer: el simulador es reiniciarà sense dades i et
                  tornarà a demanar el codi d’alumne.
                </p>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={close}
                    className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 font-bold hover:bg-slate-50"
                  >
                    Cancel·lar
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold flex items-center gap-1.5"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    Continuar
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="p-4 space-y-3 text-xs">
                <p className="text-slate-700 font-semibold">
                  Segon pas de seguretat: escriu{' '}
                  <strong className="font-mono">{PANIC_CONFIRM_WORD}</strong> en majúscules per
                  habilitar l’esborrat.
                </p>
                <label
                  htmlFor="panic-confirm"
                  className="block text-[11px] font-bold text-slate-500 uppercase"
                >
                  Confirmació
                </label>
                <input
                  ref={inputRef}
                  id="panic-confirm"
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={PANIC_CONFIRM_WORD}
                  aria-invalid={text.length > 0 && !confirmationValid}
                  className="w-full font-mono text-sm p-2 border border-slate-300 rounded"
                />

                {error && (
                  <p role="alert" className="text-[11px] text-red-600 font-semibold">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setText('');
                    }}
                    disabled={working}
                    className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 disabled:opacity-50"
                  >
                    Enrere
                  </button>
                  <button
                    type="button"
                    onClick={execute}
                    disabled={!confirmationValid || working}
                    className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold flex items-center gap-1.5"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    {working ? 'Esborrant…' : 'Esborrar tot ara'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default PanicRgpdButton;
