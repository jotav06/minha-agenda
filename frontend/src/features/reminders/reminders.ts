import type { ReminderSettings, RoutineItem } from '../../db/types';
import { parseTimeRange } from '../home/nextStep';

export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, before: 10, streak: true };

/** Hora (em minutos) a partir da qual avisa que a sequência acaba hoje. */
export const STREAK_REMINDER_AT = 20 * 60;
/** Depois do início, ainda vale avisar por alguns minutos (o app pode ter ficado parado). */
const GRACE = 5;

export interface Reminder {
  /** Identifica o aviso: o mesmo não é mostrado duas vezes. */
  key: string;
  title: string;
  body: string;
}

export interface ReminderInput {
  date: string;
  minutes: number;
  items: readonly RoutineItem[];
  isDone: (item: RoutineItem) => boolean;
  snoozedUntil: (item: RoutineItem) => number | undefined;
  settings: ReminderSettings;
  streak: { current: number; activeToday: boolean };
}

/** Lembretes que devem aparecer agora. Função pura: o agendamento fica no hook. */
export function dueReminders(input: ReminderInput): Reminder[] {
  const { date, minutes, settings } = input;
  if (!settings.enabled) return [];
  const due: Reminder[] = [];
  for (const item of input.items) {
    if (input.isDone(item)) continue;
    const start = input.snoozedUntil(item) ?? parseTimeRange(item.time)?.[0];
    if (start === undefined) continue;
    if (minutes >= start - settings.before && minutes <= start + GRACE) {
      const inMinutes = start - minutes;
      due.push({
        key: `${date}:${item.id}:${String(start)}`,
        title: item.label,
        body: inMinutes > 0 ? `Começa em ${String(inMinutes)} min.` : 'Está na hora. Bora?'
      });
    }
  }
  const { current, activeToday } = input.streak;
  if (settings.streak && current > 0 && !activeToday && minutes >= STREAK_REMINDER_AT) {
    due.push({
      key: `${date}:sequencia`,
      title: `Sua sequência de ${String(current)} ${current === 1 ? 'dia' : 'dias'} acaba hoje`,
      body: 'Qualquer atividade conta. Dez minutos já salvam o dia.'
    });
  }
  return due;
}
