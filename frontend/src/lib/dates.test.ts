import { describe, expect, it } from 'vitest';
import { addDays, daysInMonth, greeting, isInWeek, lastDays, toISODate, weekStart } from './dates';

describe('datas locais', () => {
  it('formata a data local sem converter para UTC', () => {
    expect(toISODate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('semana começa na segunda-feira', () => {
    expect(weekStart(new Date(2026, 11, 29))).toBe('2026-12-28'); // terça
    expect(weekStart(new Date(2027, 0, 3))).toBe('2026-12-28'); // domingo
  });

  it('verifica se a data está na semana', () => {
    expect(isInWeek('2027-01-03', '2026-12-28')).toBe(true);
    expect(isInWeek('2027-01-04', '2026-12-28')).toBe(false);
    expect(isInWeek(undefined, '2026-12-28')).toBe(false);
  });

  it('soma dias atravessando meses e anos', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(lastDays(3, '2027-03-01')).toEqual(['2027-02-27', '2027-02-28', '2027-03-01']);
  });

  it('conta os dias do mês, inclusive fevereiro bissexto', () => {
    expect(daysInMonth('2028-02')).toBe(29);
    expect(daysInMonth('2027-02')).toBe(28);
  });

  it('cumprimenta conforme o horário', () => {
    expect(greeting(8)).toBe('Bom dia!');
    expect(greeting(14)).toBe('Boa tarde!');
    expect(greeting(21)).toBe('Boa noite!');
  });
});
