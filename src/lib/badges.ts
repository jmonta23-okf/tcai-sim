/**
 * badges.ts — 6 insígnies formatives derivades d'evidències reals de TCAI-SIM.
 *
 * Cada insígnia es desbloqueja només amb dades de `actionLogs` (estació
 * completada i, quan cal, sense errors ni Línies Vermelles). Cap insígnia
 * per clics ornamentals.
 */

import type { ActionLog } from './exportSchema';
import type { EvidenceSummary } from './evidence';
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

/** Avalua les 6 insígnies sobre les evidències de l'alumne actiu. */
export function evaluateBadges(
  evidence: EvidenceSummary,
  logs: readonly ActionLog[]
): Record<BadgeId, boolean> {
  const byModule = new Map(evidence.modules.map((m) => [m.moduleId, m]));

  const isCompleted = (moduleId: string): boolean =>
    byModule.get(moduleId)?.completed === true;

  const isClean = (moduleId: string): boolean => {
    const rows = logs.filter((l) => l.moduleId === moduleId);
    return rows.length > 0 && !rows.some((l) => l.isError);
  };

  const lvIds = redLineCases().map((c) => c.id);
  const lvOkIds = new Set(
    logs
      .filter((l) => l.moduleId === 'trap-cases' && l.action === 'trap_answer')
      .map((l) => l.details ?? '')
      .filter((d) => d.endsWith(':ok'))
      .map((d) => d.split(':')[0])
  );

  const auditLogs = logs.filter((l) => l.moduleId === 'audit-ai');
  const auditPassedIds = new Set(
    auditLogs
      .filter((l) => l.action === 'ai_audit_case')
      .map((l) => l.details ?? '')
      .filter((d) => d.includes(':pass:'))
      .map((d) => d.split(':')[0])
  );
  const auditRedLine = auditLogs.some((l) => l.action === 'red_line');

  return {
    'guardia-residus': isCompleted('residus') && isClean('residus'),
    'mans-netes': isCompleted('mans-epi'),
    'mestre-constants': isCompleted('constants') && isClean('constants'),
    'cadena-esteril': isCompleted('esterilitzacio'),
    'escriba-dental': isCompleted('odontograma'),
    'detector-lv': lvIds.length > 0 && lvIds.every((id) => lvOkIds.has(id)),
    'ai-auditor': auditPassedIds.size >= 6 && !auditRedLine,
  };
}

/** Llista d'insígnies amb el seu estat per pintar-les a la interfície. */
export function getBadgeStatuses(
  evidence: EvidenceSummary,
  logs: readonly ActionLog[]
): BadgeStatus[] {
  const unlocked = evaluateBadges(evidence, logs);
  return BADGES.map((badge) => ({ ...badge, unlocked: unlocked[badge.id] }));
}
