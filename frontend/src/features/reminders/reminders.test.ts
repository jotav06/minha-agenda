import { describe, expect, it } from 'vitest';
import type { RoutineItem } from '../../db/types';
import { dueReminders, type ReminderInput } from './reminders';

const items: RoutineItem[] = [
  { id: 'leitura', time: '20:00–20:30', label: 'Leitura' },
  { id: 'livre', time: 'Noite', label: 'Livre' }
];
const base: ReminderInput = {
  date: '2026-12-30',
  minutes: 19 * 60 + 50,
  items,
  isDone: () => false,
  snoozedUntil: () => undefined,
  settings: { enabled: true, before: 10, streak: true },
  streak: { current: 0, activeToday: false }
};

describe('dueReminders', () => {
  it('avisa com antecedência só das atividades com horário', () => {
    expect(dueReminders(base)).toEqual([
      { key: '2026-12-30:leitura:1200', title: 'Leitura', body: 'Começa em 10 min.' }
    ]);
  });

  it('não avisa cedo demais, nem do que já foi feito, nem desligado', () => {
    expect(dueReminders({ ...base, minutes: 19 * 60 + 30 })).toEqual([]);
    expect(dueReminders({ ...base, isDone: () => true })).toEqual([]);
    expect(dueReminders({ ...base, settings: { ...base.settings, enabled: false } })).toEqual([]);
  });

  it('respeita o "Mais tarde"', () => {
    const snoozed = { ...base, snoozedUntil: () => 20 * 60 + 30 };
    expect(dueReminders(snoozed)).toEqual([]);
    expect(dueReminders({ ...snoozed, minutes: 20 * 60 + 25 })[0]?.key).toBe(
      '2026-12-30:leitura:1230'
    );
  });

  it('à noite, lembra da sequência em risco', () => {
    const evening = { ...base, minutes: 21 * 60, streak: { current: 4, activeToday: false } };
    expect(dueReminders(evening).map(r => r.title)).toEqual(['Sua sequência de 4 dias acaba hoje']);
    expect(dueReminders({ ...evening, streak: { current: 4, activeToday: true } })).toEqual([]);
  });
});
