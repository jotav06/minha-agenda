import { describe, expect, it } from 'vitest';
import type { AgendaRecord, FlashcardRecord } from '../db/types';
import { upcoming } from './home/metrics';
import { monthEntries } from './schedule/entries';
import {
  cleanDay,
  DEFAULT_ROUTINE,
  moveItem,
  parseRoutine,
  replaceDay,
  routineSize,
  taskKey
} from './schedule/routine';
import { dueCards, reschedule } from './tools/flashcards';

const card = (id: string, due: string): FlashcardRecord => ({
  type: 'flashcard',
  id,
  front: id,
  back: id,
  due,
  interval: 0
});

describe('flashcards', () => {
  it('mostra os vencidos, dos mais antigos para os mais novos', () => {
    const cards = [
      card('futuro', '2027-01-10'),
      card('hoje', '2027-01-01'),
      card('atrasado', '2026-12-20')
    ];
    expect(dueCards(cards, '2027-01-01').map(c => c.id)).toEqual(['atrasado', 'hoje']);
  });

  it('reagenda pelo intervalo escolhido', () => {
    expect(reschedule(card('x', '2026-12-31'), 7, '2026-12-31')).toMatchObject({
      due: '2027-01-07',
      interval: 7
    });
  });
});

const records: AgendaRecord[] = [
  { type: 'event', id: 'e1', date: '2027-01-15', title: 'Consulta', category: 'Pessoal' },
  { type: 'event', id: 'e0', date: '2026-12-10', title: 'Passado', category: 'Outro' },
  {
    type: 'collegeTask',
    id: 't1',
    title: 'Trabalho',
    subject: 'Cálculo',
    due: '2027-01-05',
    done: false
  },
  {
    type: 'collegeTask',
    id: 't2',
    title: 'Feito',
    subject: 'Física',
    due: '2027-01-06',
    done: true
  },
  { type: 'physical', id: 'p1', date: '2026-11-01', weight: 80, waist: null },
  { type: 'physical', id: 'p2', date: '2026-12-01', weight: 78.5, waist: 90 },
  {
    type: 'study',
    id: 's1',
    date: '2026-12-01',
    area: 'Inglês',
    topic: 'x',
    minutes: 25,
    questions: 0,
    correct: 0
  }
];

describe('calendário', () => {
  it('lista compromissos e prazos pendentes do mês em ordem', () => {
    expect(monthEntries(records, '2027-01').map(e => [e.date, e.title, e.deletable])).toEqual([
      ['2027-01-05', 'Trabalho', false],
      ['2027-01-15', 'Consulta', true]
    ]);
  });
});

describe('próximos compromissos', () => {
  it('lista compromissos e prazos pendentes das próximas duas semanas', () => {
    expect(upcoming(records, '2027-01-01').map(u => [u.date, u.title, u.kind])).toEqual([
      ['2027-01-05', 'Trabalho', 'deadline'],
      ['2027-01-15', 'Consulta', 'event']
    ]);
    expect(upcoming(records, '2027-01-01', 7).map(u => u.title)).toEqual(['Trabalho']);
  });
});

describe('rotina', () => {
  const a = { id: 'a', time: '07:00', label: 'Treino' };
  const b = { id: 'b', time: '', label: 'Leitura' };

  it('identifica cada atividade por semana, dia e id', () => {
    expect(taskKey('2026-12-28', 1, 'a')).toBe('2026-12-28:1:a');
  });

  it('tem um modelo padrão válido, com ids únicos', () => {
    expect(parseRoutine(DEFAULT_ROUTINE)).toEqual(DEFAULT_ROUTINE);
    const ids = DEFAULT_ROUTINE.flat().map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(routineSize(DEFAULT_ROUTINE)).toBe(ids.length);
  });

  it('rejeita rotinas malformadas', () => {
    expect(parseRoutine(undefined)).toBeUndefined();
    expect(parseRoutine([[a]])).toBeUndefined();
    expect(parseRoutine(Array.from({ length: 7 }, () => [{ id: 'x', label: '' }]))).toBeUndefined();
  });

  it('limpa, move e substitui atividades', () => {
    expect(
      cleanDay([
        { ...a, label: '  Treino ' },
        { ...b, label: ' ' }
      ])
    ).toEqual([a]);
    expect(moveItem([a, b], 1, -1)).toEqual([b, a]);
    expect(moveItem([a, b], 0, -1)).toEqual([a, b]);
    const next = replaceDay(DEFAULT_ROUTINE, 3, [b]);
    expect(next[3]).toEqual([b]);
    expect(next[2]).toBe(DEFAULT_ROUTINE[2]);
  });
});
