import { describe, expect, it } from 'vitest';
import type { AgendaRecord, Area } from '../db/types';
import { areaProgress, legacyAreas, newAreaId, parseAreas } from './areas';

const WEEK = '2026-12-28';
const leitura: Area = {
  id: 'leitura',
  name: 'Leitura',
  icon: 'book',
  measure: 'minutes',
  goal: 60
};
const violao: Area = { id: 'violao', name: 'Violão', icon: 'music', measure: 'days', goal: 3 };

const records: AgendaRecord[] = [
  { type: 'log', id: 'a', date: '2026-12-28', areaId: 'leitura', minutes: 20 },
  { type: 'log', id: 'b', date: '2026-12-29', areaId: 'leitura', minutes: 15 },
  { type: 'log', id: 'c', date: '2026-12-21', areaId: 'leitura', minutes: 99 },
  {
    type: 'task',
    id: `${WEEK}:1:x`,
    date: '2026-12-28',
    day: 1,
    time: '20:00–20:30',
    label: 'Violão',
    areaId: 'violao',
    minutes: 30
  },
  {
    type: 'task',
    id: `${WEEK}:2:x`,
    date: '2026-12-29',
    day: 2,
    time: '20:00–20:30',
    label: 'Violão',
    areaId: 'violao',
    minutes: 30,
    skipped: true
  },
  {
    type: 'study',
    id: 's',
    date: '2026-12-30',
    area: 'CNH',
    topic: 'x',
    minutes: 40,
    questions: 0,
    correct: 0
  },
  {
    type: 'workout',
    id: 'w1',
    date: '2026-12-30',
    kind: '3',
    exercise: 'x',
    sets: 3,
    reps: '10'
  },
  {
    type: 'workout',
    id: 'w2',
    date: '2026-12-30',
    kind: '3',
    exercise: 'y',
    sets: 3,
    reps: '10'
  }
];

describe('areaProgress', () => {
  it('soma os minutos da semana de uma área própria', () => {
    expect(areaProgress(leitura, records, WEEK)).toBe(35);
  });

  it('conta dias pela rotina marcada e ignora a pulada', () => {
    expect(areaProgress(violao, records, WEEK)).toBe(1);
  });

  it('mantém as contas das áreas antigas', () => {
    const [workouts, , , cnh] = legacyAreas();
    expect(areaProgress(workouts as Area, records, WEEK)).toBe(1);
    expect(areaProgress(cnh as Area, records, WEEK)).toBe(40);
  });
});

describe('parseAreas', () => {
  it('aceita áreas válidas e ajusta a meta ao limite', () => {
    expect(parseAreas([{ ...violao, goal: 12 }])).toEqual([{ ...violao, goal: 7 }]);
  });

  it('recusa formatos inválidos sem perder as áreas válidas', () => {
    expect(parseAreas('x')).toBeUndefined();
    expect(parseAreas([{ ...leitura, measure: 'horas' }, violao])).toEqual([violao]);
    expect(parseAreas([{ ...leitura, name: '' }, leitura, leitura])).toEqual([leitura]);
  });

  it('usa as metas antigas para quem vem das versões anteriores', () => {
    expect(legacyAreas({ workouts: 3 }).map(a => [a.id, a.goal])).toEqual([
      ['workouts', 3],
      ['english', 5],
      ['college', 180],
      ['cnh', 120]
    ]);
  });
});

describe('newAreaId', () => {
  it('gera um id legível e único', () => {
    expect(newAreaId('Violão & Canto', [])).toBe('violao-canto');
    expect(newAreaId('Leitura', [leitura])).toBe('leitura-2');
    expect(newAreaId('CNH', [])).toBe('cnh-2');
  });
});
