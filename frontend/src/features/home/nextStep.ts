import type { Area, RoutineItem } from '../../db/types';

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

/** Move o intervalo para começar em `start`, mantendo a duração. */
function shifted(range: [number, number] | null, start: number | undefined) {
  if (start === undefined) return range;
  const length = range ? range[1] - range[0] : 30;
  return [start, start + length] as [number, number];
}

/** Duração em minutos de um horário com início e fim ("07:00–07:30" → 30). */
export function durationOf(time: string): number | undefined {
  const marks = [...time.matchAll(/(\d{1,2})[:h](\d{2})/g)];
  if (marks.length < 2) return undefined;
  const range = parseTimeRange(time);
  return range ? range[1] - range[0] : undefined;
}

/**
 * Escolhe o que mostrar no cartão "Próximo passo": a atividade em andamento,
 * senão a próxima com horário, senão uma sem horário e, por último, a que
 * ficou para trás. `minutes` é a hora atual em minutos desde a meia-noite.
 */
export function nextStep(
  items: readonly RoutineItem[],
  isDone: (item: RoutineItem) => boolean,
  minutes: number,
  /** Novo início (em minutos) das atividades adiadas com "Mais tarde". */
  snoozedUntil: (item: RoutineItem) => number | undefined = () => undefined
): NextStep {
  if (items.length === 0) return { status: 'empty' };
  const pending = items
    .filter(item => !isDone(item))
    .map(item => ({ item, range: shifted(parseTimeRange(item.time), snoozedUntil(item)) }));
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

function missing(area: Area, n: number): string {
  if (area.id === 'workouts')
    return `${left(n)} ${n === 1 ? 'treino' : 'treinos'} pra bater a meta da semana.`;
  if (area.measure === 'minutes') return `${left(n)} min de ${area.name} pra meta da semana.`;
  if (area.measure === 'km') {
    const km = Math.round(n * 10) / 10;
    return `${km <= 1 ? 'Falta' : 'Faltam'} ${km.toLocaleString('pt-BR')} km de ${area.name} pra meta da semana.`;
  }
  return `${left(n)} ${n === 1 ? 'dia' : 'dias'} de ${area.name} pra fechar a semana.`;
}

/** Frase da semana: aponta a meta mais perto de ser batida. */
export function weeklyNudge(progress: readonly { area: Area; done: number }[]): string {
  if (progress.length === 0) return 'Escolha o que você quer acompanhar e bora começar.';
  const open = progress
    .filter(({ area, done }) => area.goal > 0 && done < area.goal)
    .sort((a, b) => b.done / b.area.goal - a.done / a.area.goal);
  const first = open[0];
  if (first === undefined) return 'Todas as metas da semana batidas. Mandou bem!';
  if (progress.every(p => p.done === 0)) return 'Semana nova, página em branco. Bora começar?';
  return missing(first.area, first.area.goal - first.done);
}
