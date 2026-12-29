import { describe, expect, it } from 'vitest';
import type { AgendaRecord } from '../db/types';
import { lastSevenDays, percent, weeklyCounts } from './stats';

const records: AgendaRecord[] = [
  {
    type: 'workout',
    id: 'w1',
    date: '2026-12-28',
    kind: '1',
    exercise: 'Flexão',
    sets: 3,
    reps: '10'
  },
  {
    type: 'workout',
    id: 'w2',
    date: '2026-12-28',
    kind: '1',
    exercise: 'Corda',
    sets: 5,
    reps: '30s'
  },
  {
    type: 'workout',
    id: 'w3',
    date: '2026-12-30',
    kind: '3',
    exercise: 'Agachamento',
    sets: 3,
    reps: '12'
  },
  {
    type: 'workout',
    id: 'old',
    date: '2026-12-20',
    kind: '0',
    exercise: 'Antigo',
    sets: 1,
    reps: '1'
  },
  {
    type: 'study',
    id: 's1',
    date: '2026-12-29',
    area: 'Inglês',
    topic: 'a',
    minutes: 20,
    questions: 0,
    correct: 0
  },
  {
    type: 'study',
    id: 's2',
    date: '2026-12-29',
    area: 'Inglês',
    topic: 'b',
    minutes: 10,
    questions: 0,
    correct: 0
  },
  {
    type: 'study',
    id: 's3',
    date: '2026-12-31',
    area: 'Faculdade',
    topic: 'c',
    minutes: 45,
    questions: 0,
    correct: 0
  },
  // Backups antigos podem trazer números como texto.
  {
    type: 'study',
    id: 's4',
    date: '2027-01-02',
    area: 'CNH',
    topic: 'd',
    minutes: '30' as unknown as number,
    questions: 10,
    correct: 8
  },
  { type: 'task', id: '2026-12-28:1:0', date: '2026-12-28', day: 1, time: '07:10', label: 'Treino' }
];

describe('metas da semana', () => {
  it('conta dias distintos de treino e inglês e soma minutos', () => {
    expect(weeklyCounts(records, '2026-12-28')).toEqual({
      workouts: 2,
      english: 1,
      college: 45,
      cnh: 30,
      tasks: 1
    });
  });

  it('últimos 7 dias, do mais antigo para o mais recente', () => {
    const days = lastSevenDays(records, '2027-01-03');
    expect(days.map(d => d.date)[0]).toBe('2026-12-28');
    expect(days[0]).toEqual({ date: '2026-12-28', workouts: 2, minutes: 0 });
    expect(days[1]).toEqual({ date: '2026-12-29', workouts: 0, minutes: 30 });
  });

  it('percentual limitado a 100 e meta zero conta como cumprida', () => {
    expect(percent(3, 5)).toBe(60);
    expect(percent(9, 5)).toBe(100);
    expect(percent(0, 0)).toBe(100);
  });
});
