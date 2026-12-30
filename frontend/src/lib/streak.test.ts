import { describe, expect, it } from 'vitest';
import type { AgendaRecord } from '../db/types';
import { heatmapWeeks, streak } from './streak';

const study = (date: string): AgendaRecord => ({
  type: 'study',
  id: date,
  date,
  area: 'Inglês',
  topic: 'x',
  minutes: 10,
  questions: 0,
  correct: 0
});
const event = (date: string): AgendaRecord => ({
  type: 'event',
  id: 'e' + date,
  date,
  title: 'x',
  category: 'Pessoal'
});

describe('streak', () => {
  it('conta dias seguidos até hoje', () => {
    const records = ['2026-12-27', '2026-12-28', '2026-12-29'].map(study);
    expect(streak(records, '2026-12-29')).toEqual({ current: 3, best: 3, activeToday: true });
  });

  it('se hoje ainda não teve atividade, a sequência vale até ontem', () => {
    const records = ['2026-12-27', '2026-12-28'].map(study);
    expect(streak(records, '2026-12-29')).toMatchObject({ current: 2, activeToday: false });
  });

  it('um dia vazio quebra a sequência, mas o recorde fica', () => {
    const records = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-29'].map(
      study
    );
    expect(streak(records, '2026-12-29')).toEqual({ current: 1, best: 4, activeToday: true });
  });

  it('compromissos não contam como atividade', () => {
    expect(streak([event('2026-12-29')], '2026-12-29')).toEqual({
      current: 0,
      best: 0,
      activeToday: false
    });
  });
});

describe('heatmapWeeks', () => {
  it('monta semanas de domingo a sábado terminando hoje', () => {
    const weeks = heatmapWeeks('2026-12-29', 2); // terça
    expect(weeks).toHaveLength(2);
    expect(weeks[0]?.[0]).toBe('2026-12-20');
    expect(weeks[1]?.[0]).toBe('2026-12-27');
    expect(weeks[1]?.[2]).toBe('2026-12-29');
    expect(weeks[1]?.[3]).toBeNull();
  });
});

describe('atividades puladas e de áreas próprias', () => {
  it('rotina pulada não conta; tempo numa área própria conta', () => {
    const skipped: AgendaRecord = {
      type: 'task',
      id: 't1',
      date: '2026-12-29',
      day: 2,
      time: '',
      label: 'Leitura',
      skipped: true
    };
    const log: AgendaRecord = {
      type: 'log',
      id: 'l1',
      date: '2026-12-28',
      areaId: 'leitura',
      minutes: 20
    };
    expect(streak([skipped, log], '2026-12-29')).toEqual({
      current: 1,
      best: 1,
      activeToday: false
    });
  });
});
