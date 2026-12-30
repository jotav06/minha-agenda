import { describe, expect, it } from 'vitest';
import type { Area } from '../../db/types';
import { buildRoutine, sessionMinutes, suggestPlan } from './routineBuilder';

const leitura: Area = {
  id: 'leitura',
  name: 'Leitura',
  icon: 'book',
  measure: 'minutes',
  goal: 120
};
const yoga: Area = { id: 'yoga', name: 'Yoga', icon: 'leaf', measure: 'days', goal: 2 };

describe('routineBuilder', () => {
  it('sugere dias espalhados e duração que fecha a meta', () => {
    expect(suggestPlan(yoga)).toMatchObject({ days: [2, 4], minutes: 30 });
    expect(suggestPlan(leitura)).toMatchObject({ days: [1, 3, 5], minutes: 40 });
    expect(sessionMinutes(leitura, 4)).toBe(30);
  });

  it('monta a semana em ordem de horário, ligando cada atividade à área', () => {
    const routine = buildRoutine([
      { area: leitura, days: [1, 3], time: '21:00', minutes: 40 },
      { area: yoga, days: [1], time: '06:30', minutes: 30 },
      { area: { ...yoga, id: 'livre', name: 'Livre' }, days: [1], time: '', minutes: 30 }
    ]);
    expect(routine).toHaveLength(7);
    expect(routine[1]).toEqual([
      { id: 'yoga-1', time: '06:30–07:00', label: 'Yoga', areaId: 'yoga' },
      { id: 'leitura-1', time: '21:00–21:40', label: 'Leitura', areaId: 'leitura' },
      { id: 'livre-1', time: '', label: 'Livre', areaId: 'livre' }
    ]);
    expect(routine[0]).toEqual([]);
    expect(routine[3]?.map(i => i.id)).toEqual(['leitura-3']);
  });
});
