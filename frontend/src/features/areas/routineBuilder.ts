import type { Area, RoutineItem, WeeklyRoutine } from '../../db/types';
import { formatMinutes, parseTimeRange } from '../home/nextStep';

/** Quando cada área entra na semana: dias (0 = domingo), horário de início e duração. */
export interface AreaPlan {
  area: Area;
  days: number[];
  /** "HH:MM" ou vazio (sem horário fixo). */
  time: string;
  minutes: number;
}

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Sugestão inicial: dias espalhados na semana e uma duração que fecha a meta. */
export function suggestPlan(area: Area): AreaPlan {
  const count = area.measure === 'days' ? Math.max(1, Math.min(7, area.goal)) : 3;
  const spread: Record<number, number[]> = {
    1: [3],
    2: [2, 4],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 4, 5],
    6: [1, 2, 3, 4, 5, 6]
  };
  const days = spread[count] ?? WEEKDAY_ORDER;
  return { area, days, time: '', minutes: sessionMinutes(area, days.length) };
}

/** Duração de cada sessão: para metas em minutos, divide a meta pelos dias (múltiplos de 5). */
export function sessionMinutes(area: Area, dayCount: number): number {
  if (area.measure === 'km') return 45; // uma corrida ou caminhada típica
  if (area.measure === 'days' || dayCount === 0) return 30;
  return Math.min(240, Math.max(10, Math.round(area.goal / dayCount / 5) * 5));
}

const sortKey = (item: RoutineItem) => parseTimeRange(item.time)?.[0] ?? 24 * 60;

/** Monta a rotina semanal a partir dos planos de cada área. */
export function buildRoutine(plans: readonly AreaPlan[]): WeeklyRoutine {
  return Array.from({ length: 7 }, (_, day) =>
    plans
      .filter(p => p.days.includes(day))
      .map(({ area, time, minutes }): RoutineItem => {
        const start = parseTimeRange(time)?.[0];
        return {
          id: `${area.id}-${String(day)}`,
          time: start === undefined ? '' : `${time}–${formatMinutes((start + minutes) % 1440)}`,
          label: area.name,
          areaId: area.id
        };
      })
      .sort((a, b) => sortKey(a) - sortKey(b))
  );
}
