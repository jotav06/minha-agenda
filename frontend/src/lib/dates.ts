import type { ISODate } from '../db/types';

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Data local (não UTC) no formato AAAA-MM-DD. */
export function toISODate(date: Date): ISODate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function today(): ISODate {
  return toISODate(new Date());
}

export function parseISODate(value: ISODate): Date {
  const [y = 0, m = 1, d = 1] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Segunda-feira da semana da data. */
export function weekStart(date: Date = new Date()): ISODate {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISODate(d);
}

export function isInWeek(value: unknown, start: ISODate): value is ISODate {
  return typeof value === 'string' && value >= start && value <= addDays(start, 6);
}

export function daysInMonth(yearMonth: string): number {
  const [y = 0, m = 1] = yearMonth.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function lastDays(count: number, end: ISODate = today()): ISODate[] {
  return Array.from({ length: count }, (_, i) => addDays(end, i - count + 1));
}

export function formatDate(value: ISODate): string {
  return parseISODate(value).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

/** Ex.: "quarta-feira, 30 de dezembro". */
export function longToday(date: Date = new Date()): string {
  return date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function greeting(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Bom dia!';
  return hour < 18 ? 'Boa tarde!' : 'Boa noite!';
}
