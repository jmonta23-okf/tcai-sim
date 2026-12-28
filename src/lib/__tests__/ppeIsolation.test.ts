import { describe, expect, it } from 'vitest';
import {
  DOFFING_ORDER,
  DONNING_ORDER,
  HAND_MOMENT_QUESTIONS,
  ISOLATION_SCENARIOS,
  evaluateHandMoments,
  evaluateIsolation,
  evaluatePpeSequence,
} from '../ppeIsolation';

describe('5 moments de l’OMS', () => {
  const moments = HAND_MOMENT_QUESTIONS.filter((q) => q.isMoment);

  it('hi ha exactament 5 moments correctes i 3 distractors', () => {
    expect(moments).toHaveLength(5);
    expect(HAND_MOMENT_QUESTIONS.filter((q) => !q.isMoment)).toHaveLength(3);
  });

  it('encertar els 5 moments passa el repte', () => {
    const res = evaluateHandMoments(moments.map((q) => q.id));
    expect(res.passed).toBe(true);
    expect(res.selectedCorrect).toBe(5);
  });

  it('marcar un distractor o deixar-ne un sense marcar no passa', () => {
    const withExtra = evaluateHandMoments([...moments.map((q) => q.id), 'x1']);
    expect(withExtra.passed).toBe(false);
    expect(withExtra.wrongSelected).toEqual(['x1']);

    const missingOne = evaluateHandMoments(moments.slice(1).map((q) => q.id));
    expect(missingOne.passed).toBe(false);
    expect(missingOne.missing).toHaveLength(1);
  });
});

describe('seqüència d’EPI', () => {
  it('l’ordre de col·locació és bata → mascareta → ulleres → guants', () => {
    expect([...DONNING_ORDER]).toEqual(['bata', 'mascareta', 'ulleres', 'guants']);
    expect(evaluatePpeSequence('donning', DONNING_ORDER).passed).toBe(true);
  });

  it('la retirada segura comença pels guants', () => {
    expect(DOFFING_ORDER[0]).toBe('guants');
    expect(evaluatePpeSequence('doffing', DOFFING_ORDER).passed).toBe(true);
  });

  it('Línia Vermella: retirar la mascareta abans que els guants', () => {
    const res = evaluatePpeSequence('doffing', ['mascareta', 'guants', 'bata', 'ulleres']);
    expect(res.passed).toBe(false);
    expect(res.redLine).toBe(true);
    expect(res.message).toContain('Línia Vermella');
  });

  it('ordre incorrecte sense Línia Vermella', () => {
    const res = evaluatePpeSequence('donning', ['guants', 'bata', 'mascareta', 'ulleres']);
    expect(res.passed).toBe(false);
    expect(res.redLine).toBe(false);
  });

  it('seqüència incompleta no passa', () => {
    expect(evaluatePpeSequence('donning', ['bata', 'mascareta']).passed).toBe(false);
  });
});

describe('aïllaments', () => {
  it('hi ha 4 escenaris clínics', () => {
    expect(ISOLATION_SCENARIOS).toHaveLength(4);
  });

  it('assigna el tipus correcte a cada escenari', () => {
    const expected: Record<string, string> = {
      cdiff: 'contacte',
      grip: 'gotes',
      tb: 'aeri',
      sarm: 'contacte',
    };
    for (const scenario of ISOLATION_SCENARIOS) {
      expect(scenario.answer).toBe(expected[scenario.id]);
      expect(evaluateIsolation(scenario, scenario.answer).correct).toBe(true);
    }
  });

  it('una resposta incorrecta explica el tipus correcte', () => {
    const tb = ISOLATION_SCENARIOS.find((s) => s.id === 'tb');
    if (!tb) return;
    const res = evaluateIsolation(tb, 'gotes');
    expect(res.correct).toBe(false);
    expect(res.message).toContain('Aïllament aeri');
  });
});
