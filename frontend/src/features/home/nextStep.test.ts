import { describe, expect, it } from 'vitest';
import type { Area, RoutineItem } from '../../db/types';
import { legacyAreas } from '../../lib/areas';
import { durationOf, formatMinutes, nextStep, parseTimeRange, weeklyNudge } from './nextStep';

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
  const areas = legacyAreas();
  const progressWith = (done: Partial<Record<string, number>>) =>
    areas.map(area => ({ area, done: done[area.id] ?? 0 }));

  it('incentiva a começar quando a semana está zerada', () => {
    expect(weeklyNudge(progressWith({}))).toMatch(/Bora começar/);
  });

  it('aponta a meta mais perto de ser batida', () => {
    expect(weeklyNudge(progressWith({ workouts: 3, english: 1 }))).toBe(
      'Faltam 2 treinos pra bater a meta da semana.'
    );
    expect(weeklyNudge(progressWith({ workouts: 4 }))).toBe(
      'Falta 1 treino pra bater a meta da semana.'
    );
  });

  it('fala das áreas criadas pela pessoa', () => {
    const leitura: Area = {
      id: 'leitura',
      name: 'Leitura',
      icon: 'book',
      measure: 'minutes',
      goal: 60
    };
    const violao: Area = { id: 'violao', name: 'Violão', icon: 'music', measure: 'days', goal: 3 };
    expect(
      weeklyNudge([
        { area: leitura, done: 40 },
        { area: violao, done: 1 }
      ])
    ).toBe('Faltam 20 min de Leitura pra meta da semana.');
    expect(weeklyNudge([{ area: violao, done: 2 }])).toBe(
      'Falta 1 dia de Violão pra fechar a semana.'
    );
  });

  it('comemora quando todas as metas foram batidas', () => {
    expect(weeklyNudge(progressWith({ workouts: 5, english: 5, college: 180, cnh: 120 }))).toMatch(
      /batidas/
    );
  });

  it('sem áreas, convida a escolher', () => {
    expect(weeklyNudge([])).toMatch(/Escolha/);
  });
});

describe('Mais tarde', () => {
  const none = () => false;

  it('adia a atividade para o novo horário', () => {
    const snoozed = (i: RoutineItem) => (i.id === 'treino' ? at('07:40') : undefined);
    expect(nextStep(day, none, at('07:10'), snoozed)).toMatchObject({
      status: 'next',
      item: { id: 'treino' },
      start: at('07:40')
    });
  });

  it('calcula a duração do horário', () => {
    expect(durationOf('07:00–07:30')).toBe(30);
    expect(durationOf('19:00')).toBeUndefined();
    expect(durationOf('Tarde')).toBeUndefined();
  });
});
