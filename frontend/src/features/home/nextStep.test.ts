import { describe, expect, it } from 'vitest';
import type { RoutineItem } from '../../db/types';
import { DEFAULT_GOALS, type WeeklyCounts } from '../../lib/stats';
import { formatMinutes, nextStep, parseTimeRange, weeklyNudge } from './nextStep';

const item = (id: string, time: string): RoutineItem => ({ id, time, label: id });
const day = [
  item('treino', '07:00–07:30'),
  item('ingles', '08:00–08:30'),
  item('trabalho', '09:00–18:00'),
  item('leitura', 'Noite')
];
const at = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

describe('parseTimeRange', () => {
  it('lê intervalos, horários soltos e textos sem hora', () => {
    expect(parseTimeRange('07:00–07:30')).toEqual([420, 450]);
    expect(parseTimeRange('19:00')).toEqual([1140, 1200]);
    expect(parseTimeRange('8h30')).toEqual([510, 570]);
    expect(parseTimeRange('Tarde')).toBeNull();
  });

  it('formata minutos como hora', () => {
    expect(formatMinutes(510)).toBe('08:30');
  });
});

describe('nextStep', () => {
  const none = () => false;

  it('mostra a atividade em andamento', () => {
    expect(nextStep(day, none, at('07:10'))).toMatchObject({
      status: 'now',
      item: { id: 'treino' },
      pending: 4
    });
  });

  it('antes do horário, mostra a próxima', () => {
    expect(nextStep(day, none, at('06:00'))).toMatchObject({ status: 'next', start: 420 });
  });

  it('pula o que já foi feito', () => {
    const done = (i: RoutineItem) => i.id === 'treino';
    expect(nextStep(day, done, at('07:10'))).toMatchObject({
      status: 'next',
      item: { id: 'ingles' },
      pending: 3
    });
  });

  it('depois dos horários, sugere a atividade sem hora e então a que ficou pra trás', () => {
    expect(nextStep(day, none, at('22:00'))).toMatchObject({
      status: 'anytime',
      item: { id: 'leitura' }
    });
    const onlyTimed = day.slice(0, 2);
    expect(nextStep(onlyTimed, none, at('22:00'))).toMatchObject({
      status: 'late',
      item: { id: 'ingles' }
    });
  });

  it('dia vazio e dia concluído', () => {
    expect(nextStep([], none, 0)).toEqual({ status: 'empty' });
    expect(nextStep(day, () => true, 0)).toEqual({ status: 'done' });
  });
});

describe('weeklyNudge', () => {
  const counts = (patch: Partial<WeeklyCounts>): WeeklyCounts => ({
    workouts: 0,
    english: 0,
    college: 0,
    cnh: 0,
    tasks: 0,
    ...patch
  });

  it('semana zerada convida a começar', () => {
    expect(weeklyNudge(counts({}), DEFAULT_GOALS)).toMatch(/Bora começar/);
  });

  it('aponta a meta mais perto de ser batida', () => {
    expect(weeklyNudge(counts({ workouts: 3, english: 1 }), DEFAULT_GOALS)).toBe(
      'Faltam 2 treinos pra bater a meta da semana.'
    );
    expect(weeklyNudge(counts({ workouts: 4 }), DEFAULT_GOALS)).toBe(
      'Falta 1 treino pra bater a meta da semana.'
    );
  });

  it('comemora quando tudo foi batido', () => {
    expect(
      weeklyNudge(counts({ workouts: 5, english: 5, college: 180, cnh: 120 }), DEFAULT_GOALS)
    ).toMatch(/batidas/);
  });
});
