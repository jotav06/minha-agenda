import type { AgendaRecord, ISODate } from '../db/types';
import { addDays, parseISODate, today } from './dates';

/** Conta para a sequência: treino, estudo, corrida, atividade de uma área, rotina feita ou medida. */
export function isActivity(r: AgendaRecord): r is Extract<AgendaRecord, { date: ISODate }> {
  if (r.type === 'task') return !r.skipped;
  return (
    r.type === 'workout' ||
    r.type === 'study' ||
    r.type === 'physical' ||
    r.type === 'log' ||
    r.type === 'run'
  );
}

/** Dias com alguma atividade. */
export function activeDays(records: AgendaRecord[]): Set<ISODate> {
  const days = new Set<ISODate>();
  for (const r of records) if (isActivity(r)) days.add(r.date);
  return days;
}

export interface Streak {
  /** Dias seguidos até hoje (ou até ontem, se hoje ainda não teve atividade). */
  current: number;
  best: number;
  activeToday: boolean;
}

export function streak(records: AgendaRecord[], end: ISODate = today()): Streak {
  const days = activeDays(records);
  const activeToday = days.has(end);
  let current = 0;
  for (let day = activeToday ? end : addDays(end, -1); days.has(day); day = addDays(day, -1))
    current++;

  let best = 0;
  for (const day of days) {
    if (days.has(addDays(day, -1))) continue; // só conta a partir do início de cada sequência
    let length = 1;
    while (days.has(addDays(day, length))) length++;
    best = Math.max(best, length);
  }
  return { current, best: Math.max(best, current), activeToday };
}

/** Quantidade de atividades por dia, para o mapa de consistência. */
export function activityCounts(records: AgendaRecord[]): Map<ISODate, number> {
  const counts = new Map<ISODate, number>();
  for (const r of records) if (isActivity(r)) counts.set(r.date, (counts.get(r.date) ?? 0) + 1);
  return counts;
}

/**
 * Semanas (domingo a sábado) que terminam na semana de `end`, da mais antiga para a atual.
 * Dias depois de `end` vêm como `null`.
 */
export function heatmapWeeks(end: ISODate, weeks: number): (ISODate | null)[][] {
  const endDay = parseISODate(end).getDay();
  const firstSunday = addDays(end, -endDay - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(firstSunday, w * 7 + d);
      return day > end ? null : day;
    })
  );
}
