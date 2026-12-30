import { useSetting } from '../../db/repository';
import type { RoutineItem, TaskRecord, WeeklyRoutine } from '../../db/types';
import { today } from '../../lib/dates';
import { durationOf } from '../home/nextStep';

export type { RoutineItem, WeeklyRoutine };

const item = (day: number, index: number, time: string, label: string): RoutineItem => ({
  id: `padrao-${String(day)}-${String(index)}`,
  time,
  label
});

const weekday = (day: number, evening: string): RoutineItem[] => [
  item(day, 0, '07:00–07:30', 'Treino do dia'),
  item(day, 1, '08:00–08:30', 'Inglês'),
  item(day, 2, '09:00–18:00', 'Trabalho'),
  item(day, 3, '20:00–21:00', evening)
];

/** Modelo genérico para quem ainda não montou a própria rotina (0 = domingo). */
export const DEFAULT_ROUTINE: WeeklyRoutine = [
  [item(0, 0, 'Livre', 'Descanso e lazer'), item(0, 1, '19:00–19:20', 'Planejar a semana')],
  weekday(1, 'Faculdade: aulas'),
  weekday(2, 'CNH: teoria'),
  weekday(3, 'Faculdade: atividades'),
  weekday(4, 'Leitura ou descanso'),
  weekday(5, 'Faculdade: revisão'),
  [
    item(6, 0, '09:00–09:40', 'Treino completo'),
    item(6, 1, '10:00–11:00', 'CNH: simulado'),
    item(6, 2, 'Tarde', 'Lazer')
  ]
];

const isText = (value: unknown, min: number, max: number): value is string =>
  typeof value === 'string' && value.length >= min && value.length <= max;

const isItem = (value: unknown): value is RoutineItem => {
  if (typeof value !== 'object' || value === null) return false;
  const { id, time, label, areaId } = value as Record<string, unknown>;
  return (
    isText(id, 1, 80) &&
    isText(time, 0, 40) &&
    isText(label, 1, 120) &&
    (areaId === undefined || isText(areaId, 1, 80))
  );
};

/**
 * Valida a rotina salva (ela também pode chegar por um backup importado).
 * Sem zod de propósito: este módulo vai no carregamento inicial, que fica menor assim.
 */
export function parseRoutine(value: unknown): WeeklyRoutine | undefined {
  if (!Array.isArray(value) || value.length !== 7) return undefined;
  const days = value as unknown[];
  if (!days.every(day => Array.isArray(day) && (day as unknown[]).every(isItem))) return undefined;
  return days.map(day =>
    (day as RoutineItem[]).map(({ id, time, label, areaId }) =>
      areaId === undefined ? { id, time, label } : { id, time, label, areaId }
    )
  );
}

/** Rotina salva ou, se não houver uma válida, o modelo padrão. */
export function useRoutine(): { routine: WeeklyRoutine; isCustom: boolean } {
  const saved = parseRoutine(useSetting('routine'));
  return { routine: saved ?? DEFAULT_ROUTINE, isCustom: saved !== undefined };
}

export function routineSize(routine: WeeklyRoutine): number {
  return routine.reduce((total, items) => total + items.length, 0);
}

/** ID do registro que marca uma atividade da rotina numa semana. */
export function taskKey(week: string, day: number, itemId: string): string {
  return `${week}:${String(day)}:${itemId}`;
}

/** Registro que marca a atividade como feita (ou pulada) nesta semana. */
export function taskRecord(
  week: string,
  day: number,
  item: RoutineItem,
  skipped = false
): TaskRecord {
  const record: TaskRecord = {
    id: taskKey(week, day, item.id),
    type: 'task',
    date: today(),
    day,
    time: item.time,
    label: item.label
  };
  if (skipped) record.skipped = true;
  if (item.areaId) {
    record.areaId = item.areaId;
    const minutes = durationOf(item.time);
    if (minutes !== undefined) record.minutes = minutes;
  }
  return record;
}

/** Semana sem nenhuma atividade (quem pula o primeiro acesso começa do zero). */
export const EMPTY_ROUTINE: WeeklyRoutine = Array.from({ length: 7 }, () => []);

/** Remove linhas sem atividade e espaços nas pontas. */
export function cleanDay(items: RoutineItem[]): RoutineItem[] {
  return items
    .map(({ areaId, ...i }) => ({
      ...i,
      time: i.time.trim(),
      label: i.label.trim(),
      ...(areaId ? { areaId } : {})
    }))
    .filter(i => i.label !== '');
}

export function moveItem(items: RoutineItem[], index: number, delta: -1 | 1): RoutineItem[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target] as RoutineItem, next[index] as RoutineItem];
  return next;
}

export function replaceDay(
  routine: WeeklyRoutine,
  day: number,
  items: RoutineItem[]
): WeeklyRoutine {
  return routine.map((current, i) => (i === day ? items : current));
}
