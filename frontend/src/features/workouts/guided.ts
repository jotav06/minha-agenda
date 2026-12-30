import type { ISODate, WorkoutRecord } from '../../db/types';
import { toNumber } from '../../lib/forms';
import type { PlanItem } from './plans';

/** Quantas séries (ou voltas) marcar: "3×6–10" → 3, "2–3×10" → 3, "… × 5" → 5, "3 voltas" → 3. */
export function setsFor([name, prescription]: PlanItem): number {
  const prefix = /(\d+)(?:\s*[–-]\s*(\d+))?\s*×/.exec(prescription);
  if (prefix) return Number(prefix[2] ?? prefix[1]);
  const rounds = /×\s*(\d+)\s*$/.exec(prescription) ?? /(\d+)\s*voltas/.exec(name);
  return rounds ? Number(rounds[1]) : 1;
}

/** Repetições sugeridas: o que vem depois do "×" ("3×6–10" → "6–10"). */
export function repsFor(prescription: string): string {
  const match = /^\s*\d+(?:\s*[–-]\s*\d+)?\s*×\s*(.+)$/.exec(prescription);
  return (match?.[1] ?? prescription).trim();
}

/** Itens só informativos (descanso), sem séries para marcar. */
export const isRestItem = ([name]: PlanItem) => /^descanso/i.test(name);

/** ID do registro do treino guiado: um por exercício e dia. */
export const guidedId = (date: ISODate, exercise: string) =>
  `treino:${date}:${exercise
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;

/**
 * Novo total de séries ao tocar na bolinha `index`: tocar numa já feita volta até ela
 * (desfaz), tocar numa pendente marca até ela.
 */
export const toggleSets = (done: number, index: number) => (index < done ? index : index + 1);

export interface WorkoutDay {
  date: ISODate;
  records: WorkoutRecord[];
  sets: number;
}

/** Histórico agrupado por dia, do mais recente para o mais antigo. */
export function groupByDay(records: WorkoutRecord[]): WorkoutDay[] {
  const days = new Map<ISODate, WorkoutRecord[]>();
  for (const r of records) days.set(r.date, [...(days.get(r.date) ?? []), r]);
  return [...days.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, rows]) => ({
      date,
      records: rows,
      sets: rows.reduce((sum, r) => sum + toNumber(r.sets), 0)
    }));
}
