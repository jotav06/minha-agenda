import type { Goals, RoutineItem } from '../../db/types';
import type { WeeklyCounts } from '../../lib/stats';

export type StepStatus = 'now' | 'next' | 'late' | 'anytime';

export type NextStep =
  | { status: StepStatus; item: RoutineItem; start: number | null; pending: number }
  | { status: 'done' | 'empty' };

/** "07:00–07:30" → [420, 450]; "19:00" → [1140, 1200]; "Tarde" → null. */
export function parseTimeRange(time: string): [number, number] | null {
  const marks = [...time.matchAll(/(\d{1,2})[:h](\d{2})/g)].map(
    ([, h, m]) => Number(h) * 60 + Number(m)
  );
  const [start, end] = marks;
  if (start === undefined) return null;
  return [start, end !== undefined && end > start ? end : start + 60];
}

/**
 * Escolhe o que mostrar no cartão "Próximo passo": a atividade em andamento,
 * senão a próxima com horário, senão uma sem horário e, por último, a que
 * ficou para trás. `minutes` é a hora atual em minutos desde a meia-noite.
 */
export function nextStep(
  items: readonly RoutineItem[],
  isDone: (item: RoutineItem) => boolean,
  minutes: number
): NextStep {
  if (items.length === 0) return { status: 'empty' };
  const pending = items
    .filter(item => !isDone(item))
    .map(item => ({ item, range: parseTimeRange(item.time) }));
  if (pending.length === 0) return { status: 'done' };

  const timed = pending
    .filter((p): p is { item: RoutineItem; range: [number, number] } => p.range !== null)
    .sort((a, b) => a.range[0] - b.range[0]);
  const result = (status: StepStatus, item: RoutineItem, start: number | null): NextStep => ({
    status,
    item,
    start,
    pending: pending.length
  });

  const current = timed.find(p => p.range[0] <= minutes && minutes < p.range[1]);
  if (current) return result('now', current.item, current.range[0]);
  const upcoming = timed.find(p => p.range[0] > minutes);
  if (upcoming) return result('next', upcoming.item, upcoming.range[0]);
  const untimed = pending.find(p => p.range === null);
  if (untimed) return result('anytime', untimed.item, null);
  const late = timed.at(-1);
  return late ? result('late', late.item, late.range[0]) : { status: 'done' };
}

export const formatMinutes = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

const left = (n: number) => `${n === 1 ? 'Falta' : 'Faltam'} ${String(n)}`;

const GOAL_TEXT: Record<keyof Goals, (left: number) => string> = {
  workouts: n => `${left(n)} ${n === 1 ? 'treino' : 'treinos'} pra bater a meta da semana.`,
  english: n => `${left(n)} ${n === 1 ? 'dia' : 'dias'} de inglês pra fechar a semana.`,
  college: n => `${left(n)} min de faculdade pra meta da semana.`,
  cnh: n => `${left(n)} min de CNH pra meta da semana.`
};

/** Frase da semana: aponta a meta mais perto de ser batida. */
export function weeklyNudge(counts: WeeklyCounts, goals: Goals): string {
  const done: Record<keyof Goals, number> = {
    workouts: counts.workouts,
    english: counts.english,
    college: counts.college,
    cnh: counts.cnh
  };
  const open = (Object.keys(GOAL_TEXT) as (keyof Goals)[])
    .filter(key => goals[key] > 0 && done[key] < goals[key])
    .sort((a, b) => done[b] / goals[b] - done[a] / goals[a]);
  const key = open[0];
  if (key === undefined) return 'Todas as metas da semana batidas. Mandou bem!';
  if (Object.values(done).every(v => v === 0))
    return 'Semana nova, página em branco. Bora começar?';
  return GOAL_TEXT[key](goals[key] - done[key]);
}
