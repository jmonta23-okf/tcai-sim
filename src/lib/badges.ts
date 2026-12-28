/**
 * badges.ts — 7 insígnies formatives derivades d'evidències reals de TCAI-SIM.
 *
 * · Les insígnies exigeixen **ítems/casos diferents** (`caseId` o clau del
 *   detall): repetir 10 vegades el mateix cas no les desbloqueja.
 * · Qualsevol Línia Vermella registrada en un mòdul en bloqueja les insígnies
 *   de precisió fins que l'estació es resol correctament.
 * · Els esdeveniments de sistema no compten com a intents.
 */

import { normalizeEventType } from './analytics';
import type { EvidenceSummary } from './evidence';
import type { ActionLog } from './exportSchema';
import { AI_AUDIT_PASS_THRESHOLD } from './aiAuditCases';
import { redLineCases } from './trapCases';

export type BadgeId =
  | 'guardia-residus'
  | 'mans-netes'
  | 'mestre-constants'
  | 'cadena-esteril'
  | 'escriba-dental'
  | 'detector-lv'
  | 'ai-auditor';

export interface BadgeDefinition {
  id: BadgeId;
  icon: string;
  title: string;
  description: string;
  moduleId: string;
}

export interface BadgeStatus extends BadgeDefinition {
  unlocked: boolean;
}

export interface BadgeContext {
  evidence: EvidenceSummary;
  logs: readonly ActionLog[];
  hasReflection?: boolean;
}

/** Nombre mínim d'ítems/casos diferents per desbloquejar una insígnia d'estació. */
export const MIN_DISTINCT_ITEMS = 3;

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: 'guardia-residus',
    icon: '♻️',
    title: 'Guardià dels Residus',
    description:
      'Ha classificat tot el lot de residus sanitaris sense cap error i sense cap Línia Vermella.',
    moduleId: 'residus',
  },
  {
    id: 'mans-netes',
    icon: '🧼',
    title: 'Mans Netes',
    description:
      'Ha superat els 5 moments de l’OMS, la seqüència d’EPI i els quatre aïllaments.',
    moduleId: 'mans-epi',
  },
  {
    id: 'mestre-constants',
    icon: '🩺',
    title: 'Mestre de Constants',
    description:
      'Ha interpretat els tres casos de constants, amb oxigenoteràpia segura i balanç hídric exacte.',
    moduleId: 'constants',
  },
  {
    id: 'cadena-esteril',
    icon: '🧫',
    title: 'Cadena Estèril',
    description:
      'Ha classificat els instruments segons Spaulding, ha ordenat la cadena i ha encertat els controls.',
    moduleId: 'esterilitzacio',
  },
  {
    id: 'escriba-dental',
    icon: '🦷',
    title: 'Escriba Dental FDI',
    description: 'Ha registrat els tres dictats de l’odontòleg amb superfície exacta.',
    moduleId: 'odontograma',
  },
  {
    id: 'detector-lv',
    icon: '🚨',
    title: 'Detector de Línies Vermelles',
    description:
      'Ha encertat tots els Trap Cases de Línia Vermella (risc autolític, anti-infoxicació, zero Tipp-Ex i via oral).',
    moduleId: 'trap-cases',
  },
  {
    id: 'ai-auditor',
    icon: '🔎',
    title: 'Auditor/a Crític/a',
    description:
      'Ha superat 6 o més dels 8 casos d’«Audita la IA» sense deixar passar cap error crític (Línia Vermella).',
    moduleId: 'audit-ai',
  },
];

/** Clau d'ítem/cas d'un log: `caseId` o el prefix del detall (`item:valor`). */
export function caseKeyOf(log: ActionLog): string {
  if (log.caseId && log.caseId.trim() !== '') return log.caseId.trim();
  const detail = (log.details ?? '').trim();
  if (detail !== '') return detail.split(':')[0];
  return log.action;
}

/**
 * Avalua les 7 insígnies sobre les evidències de l'alumne actiu.
 */
export function evaluateBadges(context: BadgeContext): Record<BadgeId, boolean> {
  const { evidence, logs } = context;
  const byModule = new Map(evidence.modules.map((m) => [m.moduleId, m]));

  const isCompleted = (moduleId: string): boolean =>
    byModule.get(moduleId)?.completed === true;

  const moduleLogs = (moduleId: string): ActionLog[] =>
    logs.filter((l) => l.moduleId === moduleId);

  const graded = (moduleId: string): ActionLog[] =>
    moduleLogs(moduleId).filter((l) => normalizeEventType(l) === 'graded_attempt');

  /** Cert si hi ha alguna Línia Vermella sense resoldre en el mòdul. */
  const hasRedLine = (moduleId: string): boolean => {
    const rows = [...moduleLogs(moduleId)].sort((a, b) =>
      a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0
    );
    const isResolvedAfter = (index: number, key: string): boolean =>
      rows.slice(index + 1).some((later) => {
        if (later.isError === true) return false;
        if (later.action === 'module_complete') return true;
        return (
          normalizeEventType(later) === 'graded_attempt' && caseKeyOf(later) === key
        );
      });
    return rows.some(
      (row, index) => row.action === 'red_line' && !isResolvedAfter(index, caseKeyOf(row))
    );
  };

  const distinctItems = (moduleId: string): number =>
    new Set(graded(moduleId).map(caseKeyOf)).size;

  const isClean = (moduleId: string): boolean => {
    const rows = graded(moduleId);
    return rows.length > 0 && !rows.some((l) => l.isError) && !hasRedLine(moduleId);
  };

  const stationBadge = (moduleId: string, needClean: boolean): boolean =>
    isCompleted(moduleId) &&
    !hasRedLine(moduleId) &&
    distinctItems(moduleId) >= MIN_DISTINCT_ITEMS &&
    (!needClean || isClean(moduleId));

  const lvIds = redLineCases().map((c) => c.id);
  const lvOkIds = new Set(
    logs
      .filter((l) => l.moduleId === 'trap-cases' && l.action === 'trap_answer')
      .filter((l) => !l.isError && (l.details ?? '').endsWith(':ok'))
      .map((l) => caseKeyOf(l))
  );

  const auditPassedIds = new Set(
    graded('audit-ai')
      .filter((l) => l.action === 'ai_audit_case' && !l.isError)
      .filter((l) => (l.details ?? '').includes(':pass:'))
      .map((l) => caseKeyOf(l))
  );

  return {
    'guardia-residus': stationBadge('residus', true),
    'mans-netes': stationBadge('mans-epi', false),
    'mestre-constants': stationBadge('constants', true),
    'cadena-esteril': stationBadge('esterilitzacio', false),
    'escriba-dental': stationBadge('odontograma', false),
    'detector-lv': lvIds.length > 0 && lvIds.every((id) => lvOkIds.has(id)),
    'ai-auditor':
      auditPassedIds.size >= AI_AUDIT_PASS_THRESHOLD && !hasRedLine('audit-ai'),
  };
}

/** Llista d'insígnies amb el seu estat per pintar-les a la interfície. */
export function getBadgeStatuses(context: BadgeContext): BadgeStatus[] {
  const unlocked = evaluateBadges(context);
  return BADGES.map((badge) => ({ ...badge, unlocked: unlocked[badge.id] }));
}
