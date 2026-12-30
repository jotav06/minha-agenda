import type { ISODate, RunRecord } from '../../db/types';
import { addDays, isInWeek, weekStart } from '../../lib/dates';

export interface RunTotals {
  count: number;
  meters: number;
  seconds: number;
  calories: number;
}

const EMPTY: RunTotals = { count: 0, meters: 0, seconds: 0, calories: 0 };

export function totalsOf(runs: readonly RunRecord[]): RunTotals {
  return runs.reduce(
    (t, r) => ({
      count: t.count + 1,
      meters: t.meters + r.distance,
      seconds: t.seconds + r.duration,
      calories: t.calories + r.calories
    }),
    EMPTY
  );
}

/** Corridas de um mês ("AAAA-MM"). */
export const inMonth = (runs: readonly RunRecord[], month: string) =>
  runs.filter(r => r.date.startsWith(month));

/** Mês anterior a "AAAA-MM". */
export function previousMonth(month: string): string {
  const [y = 0, m = 1] = month.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Km por semana nas últimas `weeks` semanas, da mais antiga para a atual. */
export function weeklyKm(
  runs: readonly RunRecord[],
  weeks: number,
  end: Date = new Date()
): { week: ISODate; km: number }[] {
  const current = weekStart(end);
  return Array.from({ length: weeks }, (_, i) => {
    const week = addDays(current, -7 * (weeks - 1 - i));
    const meters = runs.filter(r => isInWeek(r.date, week)).reduce((n, r) => n + r.distance, 0);
    return { week, km: Math.round(meters / 100) / 10 };
  });
}
