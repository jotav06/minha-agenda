import { describe, expect, it } from 'vitest';
import type { Area, WeeklyRoutine } from '../../db/types';
import { escapeText, fold, nextWeekday, routineCalendar } from './calendar';

const NOW = new Date(2026, 11, 31, 15, 0); // quinta-feira
const violao: Area = { id: 'violao', name: 'Violão', icon: 'music', measure: 'days', goal: 3 };

const routine: WeeklyRoutine = [
  [],
  [{ id: 'a1', time: '07:00–07:30', label: 'Treino; leve', areaId: 'violao' }],
  [],
  [],
  [{ id: 'a2', time: 'Tarde', label: 'Sem horário' }],
  [],
  [{ id: 'a3', time: '19:00', label: 'Violão, escalas' }]
];

describe('calendário da rotina', () => {
  it('cria um evento semanal por atividade com horário, com alarme', () => {
    const { ics, events, skipped } = routineCalendar(routine, [violao], { alarm: 10, now: NOW });
    expect(events).toBe(2);
    expect(skipped).toBe(1);
    expect(ics).toContain('DTSTART:20270104T070000');
    expect(ics).toContain('DTEND:20270104T073000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO');
    expect(ics).toContain('SUMMARY:Treino\\; leve');
    expect(ics).toContain('CATEGORIES:Violão');
    // Sem fim informado, a atividade dura uma hora.
    expect(ics).toContain('DTSTART:20270102T190000');
    expect(ics).toContain('DTEND:20270102T200000');
    expect(ics.match(/TRIGGER:-PT10M/g)).toHaveLength(2);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('pode sair sem alarme', () => {
    expect(routineCalendar(routine, [], { alarm: null, now: NOW }).ics).not.toContain('VALARM');
  });

  it('calcula a próxima data de cada dia da semana', () => {
    expect(nextWeekday(4, NOW).getDate()).toBe(31);
    expect(nextWeekday(5, NOW).getDate()).toBe(1);
  });

  it('escapa o texto e quebra linhas longas', () => {
    expect(escapeText('a,b;c\nd')).toBe('a\\,b\\;c\\nd');
    const long = `SUMMARY:${'é'.repeat(60)}`;
    const folded = fold(long);
    expect(folded.split('\r\n ').every(p => new TextEncoder().encode(p).length <= 75)).toBe(true);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });
});
