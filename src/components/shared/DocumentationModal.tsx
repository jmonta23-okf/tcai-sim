/**
 * DocumentationModal.tsx — visor de documentació 100 % offline.
 *
 * 4 pestanyes configurables (per defecte: guia ràpida, manual de l'estudiant,
 * guia docent i glossari) amb glossari cercable insensible a accents i
 * majúscules (NFD). Accessible: role="dialog", aria-modal, Escape, focus
 * inicial dins el diàleg i retorn del focus en tancar.
 */

import { useMemo, useState, type FC, type ReactNode } from 'react';
import { BookOpen, Globe, GraduationCap, Presentation, Search, X } from 'lucide-react';
import { simulatorConfig, type GlossaryTerm } from '../../config/simulatorConfig';
import { filterGlossaryTerms } from '../../lib/glossarySearch';
import { ANKI_FILENAME, buildAnkiTsv } from '../../lib/glossaryAnki';
import { downloadText } from '../../lib/download';
import { useDialogA11y } from '../../hooks/useDialogA11y';

export interface DocBlock {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface DocTab {
  id: string;
  title: string;
  subtitle?: string;
  /** Si és `glossary`, la pestanya mostra el glossari cercable. */
  kind?: 'content' | 'glossary';
  blocks?: DocBlock[];
}

const DEFAULT_DOC_TABS: readonly DocTab[] = [
  {
    id: 'guia',
    title: 'Guia ràpida',
    subtitle: 'Com funciona TCAI-SIM en tres minuts',
    blocks: [
      {
        heading: 'Què és aquest simulador',
        paragraphs: [
          `${simulatorConfig.name} (${simulatorConfig.okfNodeId}) és un simulador web local per practicar procediments del Cicle Formatiu de Grau Mitjà de Cures Auxiliars d’Infermeria (TCAI) segons el Decret 203/1997. Funciona sense connexió i no envia dades a cap servidor.`,
          'Té 7 estacions interactives: residus sanitaris, higiene de mans i EPIs, constants vitals i balanç hídric, esterilització i Spaulding, odontograma FDI, Trap Cases i «Audita la IA».',
        ],
      },
      {
        heading: 'Flux de treball',
        bullets: [
          'Entra amb un codi o àlies d’alumne (A01, A02…), mai amb el nom real ni el DNI.',
          'Fes les estacions: cada acció queda registrada localment (IndexedDB) com a evidència.',
          'Obre el resum, escriu la reflexió metacognitiva i exporta el JSON pseudonimitzat (només codi/àlies).',
          'El docent importa els JSON/CSV al panell docent, que valida amb zod, fusiona logs idèntics i avisa de col·lisions.',
        ],
      },
      {
        heading: 'Línies Vermelles (LV)',
        paragraphs: [
          'Algunes accions són inacceptables en la pràctica real (un punxant al Grup I, vaselina amb oxigen, retirar la mascareta abans dels guants, donar via oral amb disfàgia…). Quan cau una Línia Vermella, l’estació se suspèn i s’explica el perquè.',
        ],
      },
    ],
  },
  {
    id: 'manual',
    title: 'Manual de l’estudiant',
    subtitle: 'Ús diari, privadesa i resolució de problemes',
    blocks: [
      {
        heading: 'Privadesa de les dades',
        paragraphs: [
          'Tot es guarda al navegador: la base de dades local (IndexedDB), el perfil d’alumne i la reflexió. L’exportació és pseudonimitzada per defecte i només conté el codi/àlies.',
          'Si necessites esborrar dades, fes servir el botó «Pànic RGPD»: demana escriure ESBORRAR. Des de la vista d’alumne esborra només les teves dades (accions, reflexió, intents i perfil) sense tocar els casos del docent ni el paquet de l’aula; l’esborrat total del navegador és només per al docent, des del seu panell. La còpia offline de l’aplicació es conserva perquè puguis continuar treballant sense xarxa.',
        ],
      },
      {
        heading: 'Què és cada estació',
        bullets: [
          '1 · Residus: Grups I–IV del Decret 27/1999; punxants i citotòxics mai als grups I o II.',
          '2 · Mans i EPIs: els 5 moments de l’OMS, col·locació i retirada segura, i tipus d’aïllament.',
          '3 · Constants: inflat de la TA, oxigenoteràpia (MPOC 88–92 %), hidratant hidrosoluble i balanç hídric.',
          '4 · Esterilització: Spaulding, cadena i controls físic, químic i biològic.',
          '5 · Odontograma: registre FDI del dictat de l’odontòleg (mai no diagnostiques).',
          '6 · Trap Cases: 12 situacions amb temporitzador i Línies Vermelles.',
          '7 · Audita la IA: detecta errors en respostes plausibles d’una IA i classifica’ls.',
        ],
      },
      {
        heading: 'Si alguna cosa no va',
        bullets: [
          'Si no apareix la versió nova, usa el botó «Actualitza» de l’avís inferior.',
          'Si has canviat de codi d’alumne, les evidències anteriors queden associades al codi antic.',
          'El PIN docent és només un bloqueig d’UX: no protegeix dades sensibles.',
        ],
      },
    ],
  },
  {
    id: 'docent',
    title: 'Guia docent',
    subtitle: 'Panell docent, avaluació i RGPD',
    blocks: [
      {
        heading: 'Panell docent',
        paragraphs: [
          'El panell importa fitxers .json (un per alumne) i .csv d’accions. Cada fitxer es valida amb zod, s’informa dels errors de format i els payloads del mateix codi es dedupliquen conservant l’exportació més recent.',
          'Els KPIs de temps mitjà només es calculen amb logs que informin durationMs; si cap log no en porta, es mostra «—».',
        ],
      },
      {
        heading: 'Avaluació per evidències i LOGSE',
        bullets: [
          'Les evidències surten dels registres reals de l’alumnat (accions, errors, durada) i es relacionen amb els Objectius Terminals (OT).',
          'Les 7 insígnies són formatives i orientatives: no substitueixen l’avaluació del docent.',
          'El mapa àlies↔NIA és opcional, local del docent i no s’exporta mai amb els payloads.',
        ],
      },
    ],
  },
  {
    id: 'glossari',
    title: 'Glossari',
    subtitle: 'Termes clau del cicle TCAI',
    kind: 'glossary',
  },
];

const TAB_ICONS: Record<string, ReactNode> = {
  guia: <BookOpen className="w-4 h-4" aria-hidden="true" />,
  manual: <GraduationCap className="w-4 h-4" aria-hidden="true" />,
  docent: <Presentation className="w-4 h-4" aria-hidden="true" />,
  glossari: <Globe className="w-4 h-4" aria-hidden="true" />,
};


interface GlossaryStudyProps {
  terms: readonly GlossaryTerm[];
  allTerms: readonly GlossaryTerm[];
  query: string;
}

/** Glossari en mode Llista o Targetes (Flashcards) + exportació per a Anki. */
function GlossaryStudy({ terms, allTerms, query }: GlossaryStudyProps) {
  const [mode, setMode] = useState<'list' | 'cards'>('list');
  const [deck, setDeck] = useState<GlossaryTerm[]>(() => [...terms]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const safeIndex = deck.length === 0 ? 0 : Math.min(cardIndex, deck.length - 1);
  const current = deck[safeIndex];

  const goNext = () => {
    setFlipped(false);
    setCardIndex(deck.length === 0 ? 0 : (safeIndex + 1) % deck.length);
  };

  const goPrev = () => {
    setFlipped(false);
    setCardIndex(deck.length === 0 ? 0 : (safeIndex - 1 + deck.length) % deck.length);
  };

  const shuffleDeck = () => {
    const arr = [...deck];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setDeck(arr);
    setCardIndex(0);
    setFlipped(false);
  };

  const stillDontKnow = () => {
    if (deck.length === 0) return;
    const cur = deck[safeIndex];
    const rest = deck.filter((_, i) => i !== safeIndex);
    setDeck([...rest, cur]);
    setCardIndex(safeIndex < rest.length ? safeIndex : 0);
    setFlipped(false);
  };

  const exportAnki = () => {
    downloadText(
      ANKI_FILENAME,
      buildAnkiTsv(allTerms),
      'text/tab-separated-values;charset=utf-8'
    );
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex overflow-hidden rounded-md border border-slate-700" role="group" aria-label="Mode de visualització del glossari">
          <button
            type="button"
            aria-pressed={mode === 'list'}
            onClick={() => setMode('list')}
            className={`px-2.5 py-1 text-xs font-bold ${
              mode === 'list' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Llista
          </button>
          <button
            type="button"
            aria-pressed={mode === 'cards'}
            onClick={() => setMode('cards')}
            className={`px-2.5 py-1 text-xs font-bold ${
              mode === 'cards' ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Targetes (Flashcards)
          </button>
        </div>
        <button
          type="button"
          onClick={exportAnki}
          className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700"
        >
          Exportar per a Anki (.tsv)
        </button>
      </div>

      {terms.length === 0 ? (
        <p className="p-4 text-sm text-slate-400">
          Cap terme coincideix amb «{query}». Prova amb una paraula més curta.
        </p>
      ) : mode === 'list' ? (
        <dl className="space-y-3">
          {terms.map((term) => (
            <div key={term.ca} className="rounded-lg border border-slate-800 bg-slate-800/40 p-3">
              <dt className="text-sm font-semibold text-white">{term.ca}</dt>
              {(term.es || term.en) && (
                <p className="text-xs text-slate-400">
                  {[term.es, term.en].filter(Boolean).join(' · ')}
                </p>
              )}
              <dd className="mt-1 text-xs leading-relaxed text-slate-300">{term.definition}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="space-y-3">
          {current && (
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              aria-pressed={flipped}
              aria-label={flipped ? 'Targeta girada: mostra el terme' : 'Targeta: prem per girar-la'}
              className="flex min-h-[160px] w-full flex-col items-center justify-center rounded-xl border border-slate-700 bg-slate-800 p-5 text-center transition-colors hover:border-blue-500"
            >
              {flipped ? (
                <>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Definició
                  </span>
                  <span className="mt-2 text-sm leading-relaxed text-slate-200">
                    {current.definition}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Terme
                  </span>
                  <span className="mt-2 text-lg font-bold text-white">{current.ca}</span>
                  <span className="mt-2 text-xs text-slate-400">
                    Prem la targeta (o Espai/Enter) per girar-la
                  </span>
                </>
              )}
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={goPrev}
              className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
            >
              ← Anterior
            </button>
            <button
              type="button"
              onClick={goNext}
              className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
            >
              Següent →
            </button>
            <button
              type="button"
              onClick={shuffleDeck}
              className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 font-bold text-slate-200 hover:bg-slate-700"
            >
              Aleatori
            </button>
            <button
              type="button"
              onClick={stillDontKnow}
              className="rounded-md border border-amber-500/60 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-300 hover:bg-amber-500/20"
            >
              Encara no la sé
            </button>
            <span className="text-slate-400" aria-live="polite">
              {safeIndex + 1} / {deck.length}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

interface DocumentationModalProps {
  open: boolean;
  onClose: () => void;
  /** Pestanyes configurables; si no s'informa, les 4 per defecte. */
  tabs?: readonly DocTab[];
  /** Termes del glossari; per defecte els de `simulatorConfig.glossaryTerms`. */
  glossary?: readonly GlossaryTerm[];
}

export const DocumentationModal: FC<DocumentationModalProps> = ({
  open,
  onClose,
  tabs = DEFAULT_DOC_TABS,
  glossary = simulatorConfig.glossaryTerms,
}) => {
  const [activeTab, setActiveTab] = useState(tabs[0]?.id ?? 'guia');
  const [query, setQuery] = useState('');
  const dialogRef = useDialogA11y(open, onClose);

  const filteredTerms = useMemo(() => filterGlossaryTerms(glossary, query), [glossary, query]);

  if (!open) return null;

  const section = tabs.find((t) => t.id === activeTab) ?? tabs[0];
  if (!section) return null;
  const isGlossary = section.kind === 'glossary';

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/75 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-modal-title"
        className="flex h-full max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-200 shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-700 px-5 py-4">
          <div>
            <h2 id="docs-modal-title" className="text-lg font-bold text-white">
              Documentació · {simulatorConfig.shortName}
            </h2>
            <p className="text-xs text-slate-400">{section.subtitle ?? section.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tancar la documentació"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Apartats de documentació"
          className="flex flex-wrap gap-1 border-b border-slate-800 px-4 py-2"
        >
          {tabs.map((tab) => {
            const selected = tab.id === section.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`docs-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls="docs-panel"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-all ${
                  selected
                    ? 'bg-blue-700 text-white shadow'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {TAB_ICONS[tab.id] ?? <BookOpen className="w-4 h-4" aria-hidden="true" />}
                {tab.title}
              </button>
            );
          })}
        </div>

        <div
          id="docs-panel"
          role="tabpanel"
          aria-labelledby={`docs-tab-${section.id}`}
          className="flex-1 overflow-y-auto px-5 py-4 text-sm text-slate-300"
        >
          {isGlossary ? (
            <>
              <div className="mb-4">
                <label htmlFor="docs-glossary-search" className="sr-only">
                  Cercar al glossari
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="docs-glossary-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Cerca un terme (p. ex. RGPD, criteri, avaluació)…"
                    className="w-full rounded-lg border border-slate-700 bg-slate-800 py-2 pl-9 pr-3 text-sm text-slate-200 placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <p className="mt-2 text-xs text-slate-400" aria-live="polite">
                  {filteredTerms.length} de {glossary.length} termes
                </p>
              </div>

              <GlossaryStudy
                key={`${query}-${glossary.length}`}
                terms={filteredTerms}
                allTerms={glossary}
                query={query}
              />
            </>
          ) : (
            (section.blocks ?? []).map((block) => (
              <section key={block.heading} className="mb-5">
                <h3 className="mb-2 text-sm font-semibold text-white">{block.heading}</h3>
                {block.paragraphs?.map((paragraph) => (
                  <p key={paragraph} className="mb-2 leading-relaxed">
                    {paragraph}
                  </p>
                ))}
                {block.bullets && (
                  <ul className="list-disc space-y-1.5 pl-5">
                    {block.bullets.map((bullet) => (
                      <li key={bullet} className="leading-relaxed">
                        {bullet}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentationModal;
