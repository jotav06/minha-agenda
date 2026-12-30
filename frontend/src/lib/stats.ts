import type { AgendaRecord, Goals, ISODate, StudyRecord, WorkoutRecord } from '../db/types';
import { isInWeek, lastDays, today } from './dates';
import { toNumber } from './forms';

export const DEFAULT_GOALS: Goals = { workouts: 5, english: 5, college: 180, cnh: 120 };

export interface WeeklyCounts {
  /** Dias distintos com treino. */
  workouts: number;
  /** Dias distintos com estudo de inglês. */
  english: number;
  /** Minutos de faculdade. */
  college: number;
  /** Minutos de CNH. */
  cnh: number;
  /** Atividades da rotina marcadas nesta semana. */
  tasks: number;
}

const minutes = (rows: StudyRecord[]) => rows.reduce((sum, r) => sum + toNumber(r.minutes), 0);

export function weeklyCounts(records: AgendaRecord[], week: ISODate): WeeklyCounts {
  const workouts = records.filter(
    (r): r is WorkoutRecord => r.type === 'workout' && isInWeek(r.date, week)
  );
  const studies = records.filter(
    (r): r is StudyRecord => r.type === 'study' && isInWeek(r.date, week)
  );
  return {
    workouts: new Set(workouts.map(r => r.date)).size,
    english: new Set(studies.filter(r => r.area === 'Inglês').map(r => r.date)).size,
    college: minutes(studies.filter(r => r.area === 'Faculdade')),
    cnh: minutes(studies.filter(r => r.area === 'CNH')),
    tasks: records.filter(r => r.type === 'task' && !r.skipped && r.id.startsWith(week + ':'))
      .length
  };
}

export interface DailyActivity {
  date: ISODate;
  workouts: number;
  minutes: number;
}

export function lastSevenDays(records: AgendaRecord[], end: ISODate = today()): DailyActivity[] {
  return lastDays(7, end).map(date => ({
    date,
    workouts: records.filter(r => r.type === 'workout' && r.date === date).length,
    minutes:
      minutes(records.filter((r): r is StudyRecord => r.type === 'study' && r.date === date)) +
      records.reduce((sum, r) => {
        if (!('date' in r) || r.date !== date) return sum;
        if (r.type === 'log') return sum + toNumber(r.minutes);
        if (r.type === 'run') return sum + Math.round(toNumber(r.duration) / 60);
        return sum;
      }, 0)
  }));
}

export function percent(done: number, goal: number): number {
  return goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 100;
}
