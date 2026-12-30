import { describe, expect, it } from 'vitest';
import type { RunRecord } from '../../db/types';
import { inMonth, previousMonth, totalsOf, weeklyKm } from './summary';

const run = (date: string, distance: number): RunRecord => ({
  type: 'run',
  id: date,
  date,
  startedAt: `${date}T07:00:00.000Z`,
  kind: 'run',
  distance,
  duration: distance * 0.33,
  elapsed: distance * 0.33,
  calories: Math.round(distance / 14),
  route: '',
  splits: []
});

describe('resumo das corridas', () => {
  const runs = [run('2026-11-28', 5000), run('2026-12-01', 4200), run('2026-12-03', 6300)];

  it('soma o mês e acha o mês anterior', () => {
    expect(totalsOf(inMonth(runs, '2026-12'))).toMatchObject({ count: 2, meters: 10_500 });
    expect(previousMonth('2026-01')).toBe('2025-12');
    expect(previousMonth('2026-12')).toBe('2026-11');
  });

  it('agrupa os km por semana', () => {
    const weeks = weeklyKm(runs, 2, new Date(2026, 11, 4));
    expect(weeks.map(w => w.km)).toEqual([5, 10.5]);
  });
});
