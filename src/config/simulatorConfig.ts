/**
 * simulatorConfig.ts — configuració de TCAI-SIM · Hospital / Residència Blanxart.
 *
 * Terminologia PURA LOGSE (Decret 203/1997): Crèdits, Objectius Terminals (OT),
 * Indicadors d'Assoliment i Línies Vermelles (LV). Cap terme LOE.
 */

export type SimulatorRole = 'student' | 'teacher';

export interface SimulatorModuleConfig {
  /** Identificador curt i estable (sense accents ni espais). */
  id: string;
  /** Nom visible a la interfície. */
  label: string;
  /** Una frase que explica què s'hi treballa. */
  description: string;
  /** Ruta lògica de la vista (p. ex. `/residus`). */
  route: string;
  /** Rols que poden obrir el mòdul. */
  allowedRoles: SimulatorRole[];
  /** Objectius Terminals (OT) que hi dona evidència. */
  otTags: string[];
}

export interface GlossaryTerm {
  ca: string;
  es?: string;
  en?: string;
  definition: string;
}

export interface OfficialReference {
  id: string;
  title: string;
  publisher: string;
  year: string;
  url?: string;
  note?: string;
}

export interface SimulatorConfig {
  id: string;
  name: string;
  shortName: string;
  version: string;
  cycle: string;
  cycleCode: string;
  legalFramework: string;
  normativeReference: string;
  dataReferenceDate: string;
  repoUrl: string;
  demoUrl: string;
  okfNodeId: string;
  modules: SimulatorModuleConfig[];
  glossaryTerms: GlossaryTerm[];
  sampleReferences: OfficialReference[];
  defaultTeacherPinFallback: string;
}

export const STORAGE_PREFIX = 'tcai-sim';

export const simulatorConfig: SimulatorConfig = {
  id: 'tcai-sim',
  name: 'TCAI-SIM · Hospital Blanxart',
  shortName: 'TCAI-SIM',
  version: '1.3.0',
  cycle: 'CFGM Cures Auxiliars d’Infermeria (TCAI)',
  cycleCode: 'TCAI',
  legalFramework:
    'Decret 203/1997 (DOGC núm. 2464) · RD 546/1995 · RD 558/1995 · Decret 27/1999 (DOGC núm. 2828) · Llei 41/2002 · LOPS 44/2003 · Decret 150/2017 · RIA (UE) 2024/1689 (art. 50)',
  normativeReference:
    'Decret 203/1997, de 30 de juliol (DOGC núm. 2464) — currículum del Cicle Formatiu de Grau Mitjà de Cures Auxiliars d’Infermeria',
  dataReferenceDate: '2026-12-01',
  repoUrl: 'https://github.com/jmonta23-okf/tcai-sim',
  demoUrl: 'https://tcai-sim.jmonta23.workers.dev',
  okfNodeId: 'TCAI-SIM-01',
  modules: [
    {
      id: 'residus',
      label: '1 · Residus sanitaris',
      description:
        'Classificació dels Grups I–IV (Decret 27/1999) amb Línia Vermella per a punxants/tallants i citotòxics.',
      route: '/residus',
      allowedRoles: ['student'],
      otTags: ['OT5'],
    },
    {
      id: 'mans-epi',
      label: '2 · Higiene de mans, EPIs i aïllaments',
      description:
        'Els 5 moments de l’OMS, seqüència de col·locació i retirada d’EPI i tipus d’aïllament.',
      route: '/mans-epi',
      allowedRoles: ['student'],
      otTags: ['OT4'],
    },
    {
      id: 'constants',
      label: '3 · Constants vitals, O₂ i balanç hídric',
      description:
        'Interpretació de constants, oxigenoteràpia segura (MPOC 88–92 %) i balanç hídric exacte.',
      route: '/constants',
      allowedRoles: ['student'],
      otTags: ['OT4'],
    },
    {
      id: 'esterilitzacio',
      label: '4 · Esterilització i Spaulding',
      description:
        'Classificació de Spaulding, cadena d’esterilització i controls físics, químics i biològics.',
      route: '/esterilitzacio',
      allowedRoles: ['student'],
      otTags: ['OT4', 'OT9'],
    },
    {
      id: 'odontograma',
      label: '5 · Odontograma FDI',
      description:
        'Registre gràfic FDI (32 peces adult i dentició temporal) a partir del dictat de l’odontòleg.',
      route: '/odontograma',
      allowedRoles: ['student'],
      otTags: ['OT9'],
    },
    {
      id: 'trap-cases',
      label: '6 · Trap Cases i Línies Vermelles',
      description:
        '12 situacions curtes amb temporitzador, feedback raonat i Línies Vermelles crítiques.',
      route: '/trap-cases',
      allowedRoles: ['student'],
      otTags: ['OT1', 'OT7', 'OT8', 'OT13'],
    },
    {
      id: 'audit-ai',
      label: '7 · Audita la IA',
      description:
        'Auditoria de respostes plausibles d’una IA de propòsit general: detectar errors crítics, classificar-los i contrastar-los amb fonts oficials.',
      route: '/audita-la-ia',
      allowedRoles: ['student'],
      otTags: ['OT1', 'OT7'],
    },
    {
      id: 'teacher',
      label: 'Panell docent',
      description:
        'Importació dels JSON/CSV de l’alumnat, KPIs de grup, mapa local àlies↔NIA i exportació agregada.',
      route: '/teacher',
      allowedRoles: ['teacher'],
      otTags: [],
    },
  ],
  glossaryTerms: [
    {
      ca: 'FEFO',
      es: 'FEFO (first expired, first out)',
      en: 'FEFO (first expired, first out)',
      definition:
        'Criteri de gestió d’estocs: primer surt el producte que caduca abans. S’aplica a medicaments i material sanitari, especialment als termolàbils de la cadena de fred.',
    },
    {
      ca: 'Spaulding',
      es: 'Clasificación de Spaulding',
      en: 'Spaulding classification',
      definition:
        'Classificació dels instruments segons el risc de transmissió: crític (entra en teixit estèril o cavitat → esterilització), semicrític (mucoses → desinfecció d’alt nivell, DAN) i no crític (pell intacta → desinfecció baixa o mitjana).',
    },
    {
      ca: 'UPP / LPP',
      es: 'UPP / LPP',
      en: 'Pressure ulcer',
      definition:
        'Úlcera per pressió (UPP) o lesió per pressió (LPP): lesió de la pell i dels teixits tous per pressió mantinguda. Prevenció: canvis posturals cada 2–3 h, valoració amb Norton o Braden i mai massatge sobre zones envermellides.',
    },
    {
      ca: 'FDI',
      es: 'FDI',
      en: 'FDI',
      definition:
        'Notació de la Federació Dental Internacional per identificar les peces dentals: dos dígits; el primer indica el quadrant (1–4 adult, 5–8 temporal) i el segon la peça (1–8). Exemple: 16 = primer molar superior dret.',
    },
    {
      ca: 'Balanç hídric',
      es: 'Balance hídrico',
      en: 'Fluid balance',
      definition:
        'Registre de les entrades (orals, via endovenosa) menys les sortides (orina, drenatges, vòmits, pèrdues insensibles) en un període, habitualment 24 h. El resultat es pot expressar en mL i en mL/h.',
    },
    {
      ca: 'MPOC',
      es: 'EPOC',
      en: 'COPD',
      definition:
        'Malaltia pulmonar obstructiva crònica. En oxigenoteràpia, la SatO₂ objectiu és de 88–92 %: passar de 95 % pot produir hipercàpnia (efecte Haldane i pèrdua de l’estímul hipòxic).',
    },
    {
      ca: 'Efecte Haldane',
      es: 'Efecto Haldane',
      en: 'Haldane effect',
      definition:
        'L’oxigen desplaça el CO₂ de l’hemoglobina. En un pacient amb MPOC, un excés d’oxigen pot augmentar la retenció de CO₂ i empitjorar la insuficiència respiratòria.',
    },
    {
      ca: 'NANDA / NOC / NIC',
      es: 'NANDA / NOC / NIC',
      en: 'NANDA / NOC / NIC',
      definition:
        'Llenguatges estandarditzats d’infermeria: NANDA (diagnòstics), NOC (resultats) i NIC (intervencions). El TCAI pot citar-los en el registre com a llenguatge observat, però no pot diagnosticar ni prescriure.',
    },
    {
      ca: 'LOPS 44/2003',
      es: 'LOPS 44/2003',
      en: 'LOPS 44/2003',
      definition:
        'Llei d’ordenació de les professions sanitàries. Delimita les competències de cada professió: el TCAI dona cures i registra, però no diagnostica ni modifica pautes farmacològiques.',
    },
    {
      ca: 'Traçabilitat (zero Tipp-Ex)',
      es: 'Trazabilidad',
      en: 'Traceability',
      definition:
        'Tota correcció en la història clínica ha de deixar rastre: no es pot tapar amb Tipp-Ex ni esborrar. Es ratlla amb una línia, s’anota la dada correcta, la data, l’hora i qui corregeix (Llei 41/2002).',
    },
    {
      ca: 'Grup III',
      es: 'Grupo III',
      en: 'Group III',
      definition:
        'Residus sanitaris específics (Decret 27/1999): infecciosos i de risc biològic, inclosos els punxants i tallants, que van sempre a un contenidor rígid i segellat.',
    },
    {
      ca: 'Grup IV',
      es: 'Grupo IV',
      en: 'Group IV',
      definition:
        'Residus sanitaris tipificats: citotòxics i citostàtics, medicaments caducats, químics i radiactius. Tenen circuits i contenidors específics i mai es llencen amb els grups I o II.',
    },
    {
      ca: 'Braden / Norton',
      es: 'Braden / Norton',
      en: 'Braden / Norton',
      definition:
        'Escales de valoració del risc d’UPP. Norton puntua de 5 a 20 (menys de 14 = risc); Braden de 6 a 23 (menys de 18 = risc). Permeten objectivar la prevenció.',
    },
    {
      ca: 'EPI',
      es: 'EPI',
      en: 'PPE',
      definition:
        'Equip de protecció individual: bata, mascareta, protecció ocular i guants. Ordre de col·locació: bata → mascareta → protecció ocular → guants. La retirada es fa de més contaminat a menys contaminat.',
    },
    {
      ca: 'Higiene de mans (5 moments OMS)',
      es: 'Higiene de manos (5 momentos OMS)',
      en: 'Hand hygiene (WHO 5 moments)',
      definition:
        '1) abans de tocar el pacient; 2) abans d’una tasca asèptica; 3) després del risc d’exposició a fluids; 4) després de tocar el pacient; 5) després de tocar l’entorn del pacient.',
    },
    {
      ca: 'Aïllament (estàndard / contacte / gotes / aeri)',
      es: 'Aislamiento',
      en: 'Isolation',
      definition:
        'Precaucions per tallar la cadena de transmissió: estàndard per a tothom; contacte (SARM, C. difficile), gotes (grip, COVID-19) i aeri (tuberculosi pulmonar activa, xarampió).',
    },
    {
      ca: 'Oxigenoteràpia i hidratant hidrosoluble',
      es: 'Oxigenoterapia',
      en: 'Oxygen therapy',
      definition:
        'L’oxigen és un medicament: requereix prescripció i control de la SatO₂ objectiu. Amb O₂ només s’han de fer servir hidratants hidrosolubles: la vaselina i els olis són inflamables i no es poden aplicar.',
    },
    {
      ca: 'DAN',
      es: 'DAN',
      en: 'High-level disinfection',
      definition:
        'Desinfecció d’alt nivell: elimina tots els microorganismes excepte algunes espores. És el nivell mínim per a instruments semicrítics com l’endoscopi o el termòmetre rectal.',
    },
    {
      ca: 'Autoclau i controls (físic, químic, biològic)',
      es: 'Autoclave',
      en: 'Autoclave',
      definition:
        'Esterilitzador per vapor d’aigua a pressió. El control físic mira temperatura, pressió i temps; el químic, un indicador que canvia de color; el biològic, espores que han de morir (valida el procés).',
    },
    {
      ca: 'Residu punxant o tallant',
      es: 'Residuo punzante o cortante',
      en: 'Sharps waste',
      definition:
        'Agulles, fulles de bisturí, llancetes i vidre trencat. Sempre al contenidor rígid de Grup III, sense reencapsular, omplert fins a 3/4 parts com a màxim.',
    },
    {
      ca: 'Citotòxic',
      es: 'Citotóxico',
      en: 'Cytotoxic',
      definition:
        'Fàrmac capaç de danyar cèl·lules (quimioteràpia). Els residus i les bosses de perfusió van al Grup IV amb contenidor específic; mai als grups I o II.',
    },
    {
      ca: 'Broncoaspiració',
      es: 'Broncoaspiración',
      en: 'Pulmonary aspiration',
      definition:
        'Pas de contingut orofaríngic a la via aèria. En pacients amb disfàgia: posició incorporada (30–45° o 90°), menjar lent, textura adaptada o espessidors i mai decúbit supí durant l’àpat.',
    },
    {
      ca: 'Hipoglucèmia',
      es: 'Hipoglucemia',
      en: 'Hypoglycemia',
      definition:
        'Glucosa baixa (habitualment < 70 mg/dL). Si hi ha alteració de la consciència, disfàgia o vòmits, està prohibit donar res per via oral: cal avisar immediatament infermeria o el metge.',
    },
    {
      ca: 'SVB i DEA (ERC 2025)',
      es: 'SVB y DEA',
      en: 'BLS and AED',
      definition:
        'Suport vital bàsic: compressions toràciques 30:2, desfibril·lador extern automatitzat (DEA) el més aviat possible i relleu cada 2 minuts. Seguim les ERC Guidelines 2025 (Adult BLS).',
    },
  ],
  sampleReferences: [
    {
      id: 'decret-203-1997',
      title: 'Decret 203/1997, de 30 de juliol, pel qual s’estableix l’ordenació general dels ensenyaments de Formació Professional específica',
      publisher: 'DOGC núm. 2464',
      year: '1997',
      url: 'https://portaljuridic.gencat.cat/eli/es-ct/d/1997/07/30/203',
    },
    {
      id: 'rd-546-1995',
      title: 'Reial Decret 546/1995, de 7 d’abril, pel qual s’estableix el títol de Tècnic en Cures Auxiliars d’Infermeria i els corresponents ensenyaments mínims',
      publisher: 'BOE',
      year: '1995',
      url: 'https://www.boe.es/eli/es/rd/1995/04/07/546',
    },
    {
      id: 'rd-558-1995',
      title: 'Reial Decret 558/1995, de 7 d’abril, pel qual s’estableix el currículum del cicle formatiu de grau mitjà de Cures Auxiliars d’Infermeria',
      publisher: 'BOE',
      year: '1995',
      url: 'https://www.boe.es/eli/es/rd/1995/04/07/558',
    },
    {
      id: 'decret-27-1999',
      title: 'Decret 27/1999, de 2 de febrer, de gestió dels residus sanitaris',
      publisher: 'DOGC núm. 2828',
      year: '1999',
      url: 'https://portaljuridic.gencat.cat/eli/es-ct/d/1999/02/02/27',
      note: 'Classificació dels residus sanitaris en Grups I, II, III i IV.',
    },
    {
      id: 'llei-41-2002',
      title: 'Llei 41/2002, de 14 de novembre, bàsica reguladora de l’autonomia del pacient i de drets i obligacions en matèria d’informació i documentació clínica',
      publisher: 'BOE',
      year: '2002',
      url: 'https://www.boe.es/eli/es/l/2002/11/14/41',
      note: 'Veracitat, traçabilitat i seguretat de la història clínica.',
    },
    {
      id: 'lops-44-2003',
      title: 'Llei 44/2003, de 21 de novembre, d’ordenació de les professions sanitàries',
      publisher: 'BOE',
      year: '2003',
      url: 'https://www.boe.es/eli/es/lo/2003/11/21/44',
      note: 'Delimitació de competències: no intrusisme.',
    },
    {
      id: 'who-5-moments',
      title: 'WHO Guidelines on Hand Hygiene in Health Care: els 5 moments',
      publisher: 'Organització Mundial de la Salut',
      year: '2009',
      url: 'https://www.who.int/publications/i/item/9789241597906',
    },
    {
      id: 'erc-2025',
      title: 'ERC Guidelines 2025 — Adult Basic Life Support',
      publisher: 'European Resuscitation Council',
      year: '2025',
      url: 'https://www.erc.edu/guidelines',
      note: 'Compressions 30:2, DEA precoç i relleu cada 2 minuts.',
    },
    {
      id: 'oms-suicidi',
      title: 'Suicide — material i orientacions de l’OMS',
      publisher: 'Organització Mundial de la Salut',
      year: '2025',
      url: 'https://www.who.int/health-topics/suicide',
      note: 'Detecció del risc autolític i derivació immediata.',
    },
    {
      id: 'rgpd',
      title: 'Reglament (UE) 2016/679 (RGPD)',
      publisher: 'Diari Oficial de la Unió Europea',
      year: '2016',
      url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
      note: 'Protecció de dades personals i secret professional.',
    },
    {
      id: 'lopdgdd',
      title: 'Llei Orgànica 3/2018, de Protecció de Dades Personals i garantia dels drets digitals',
      publisher: 'BOE',
      year: '2018',
      url: 'https://www.boe.es/eli/es/lo/2018/12/05/3',
    },
    {
      id: 'guies-salut',
      title: 'Guies de pràctica clínica del Departament de Salut',
      publisher: 'Generalitat de Catalunya',
      year: '2026',
      url: 'https://salutweb.gencat.cat/ca/ambits_actuacio/linies_d_actuacio/professionals/guies_practica_clinica/',
    },
    {
      id: 'canal-salut',
      title: 'Canal Salut — informació de salut verificada',
      publisher: 'Generalitat de Catalunya',
      year: '2026',
      url: 'https://canalsalut.gencat.cat/',
      note: 'Font oficial per contrastar informació de salut.',
    },
    {
      id: 'llei-29-2006',
      title: 'Llei 29/2006, de 26 de juliol, de garanties i ús racional dels medicaments i productes sanitaris',
      publisher: 'BOE',
      year: '2006',
      url: 'https://www.boe.es/eli/es/l/2006/07/26/29',
    },
    {
      id: 'oms-diabetis',
      title: 'Diabetes — informació de l’OMS',
      publisher: 'Organització Mundial de la Salut',
      year: '2026',
      url: 'https://www.who.int/health-topics/diabetes',
    },
    {
      id: 'ria-2024-1689',
      title: 'Reglament (UE) 2024/1689 d’Intel·ligència Artificial (RIA), art. 50',
      publisher: 'Diari Oficial de la Unió Europea',
      year: '2024',
      url: 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj',
      note: 'Obligacions de transparència dels sistemes d’IA.',
    },
  ],
  defaultTeacherPinFallback: '1234',
};

/** Retorna la configuració d'un mòdul pel seu `id` (o `undefined`). */
export function findModule(moduleId: string): SimulatorModuleConfig | undefined {
  return simulatorConfig.modules.find((m) => m.id === moduleId);
}

/** Retorna una referència oficial pel seu `id` (o `undefined`). */
export function getReference(refId: string): OfficialReference | undefined {
  return simulatorConfig.sampleReferences.find((r) => r.id === refId);
}

/** Retorna les referències oficials d'una llista d'ids (les que existeixin). */
export function getReferences(refIds: readonly string[]): OfficialReference[] {
  return refIds
    .map((id) => getReference(id))
    .filter((ref): ref is OfficialReference => ref !== undefined);
}
