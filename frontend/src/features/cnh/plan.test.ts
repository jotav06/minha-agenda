import { describe, expect, it } from 'vitest';
import type { AgendaRecord } from '../../db/types';
import { dailyTarget, daysUntil, focusCategory, questionsOn, readiness } from './plan';
import { SIMULATION_PREFIX } from './questions';

const sim = (date: string, questions: number, correct: number, id = date): AgendaRecord => ({
  type: 'study',
  id,
  date,
  area: 'CNH',
  topic: `${SIMULATION_PREFIX}Todos`,
  minutes: 10,
  questions,
  correct
});

describe('plano da CNH', () => {
  it('conta os dias até a prova', () => {
    expect(daysUntil('2027-01-29', '2026-12-30')).toBe(30);
    expect(daysUntil('2026-12-30', '2026-12-30')).toBe(0);
    expect(daysUntil('2026-12-29', '2026-12-30')).toBe(-1);
  });

  it('aumenta a meta diária perto da prova', () => {
    expect(dailyTarget(60)).toBe(10);
    expect(dailyTarget(30)).toBe(20);
    expect(dailyTarget(7)).toBe(30);
    expect(dailyTarget(0)).toBe(10);
    expect(dailyTarget(-1)).toBe(0);
  });

  it('soma as questões do dia', () => {
    const records = [
      sim('2026-12-30', 10, 8, 'a'),
      sim('2026-12-30', 20, 15, 'b'),
      sim('2026-12-29', 30, 20)
    ];
    expect(questionsOn(records, '2026-12-30')).toBe(30);
  });

  it('mede a prontidão pelos simulados recentes', () => {
    expect(readiness([sim('2026-12-30', 10, 10)]).level).toBe('start');
    expect(readiness([sim('2026-12-30', 30, 18)])).toEqual({
      questions: 30,
      accuracy: 60,
      level: 'building'
    });
    const strong = ['2026-12-28', '2026-12-29', '2026-12-30'].map(d => sim(d, 30, 26));
    expect(readiness(strong)).toMatchObject({ questions: 90, accuracy: 87, level: 'ready' });
  });

  it('foca no assunto não praticado, depois no mais fraco', () => {
    const stats = [
      { category: 'A', questions: 10, correct: 9, attempts: 1 },
      { category: 'B', questions: 10, correct: 5, attempts: 1 }
    ];
    expect(focusCategory(['A', 'B', 'C'], stats)).toBe('C');
    expect(focusCategory(['A', 'B'], stats)).toBe('B');
    expect(focusCategory([], [])).toBeUndefined();
  });
});
