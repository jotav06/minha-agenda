import type { AgendaRecord, ISODate, StudyRecord } from '../../db/types';
import { parseISODate, today } from '../../lib/dates';
import { toNumber } from '../../lib/forms';
import { isCnhStudy, SIMULATION_PREFIX, type CategoryStats } from './questions';

/** Dias inteiros até a prova (0 = hoje, negativo = já passou). */
export function daysUntil(exam: ISODate, from: ISODate = today()): number {
  return Math.round((parseISODate(exam).getTime() - parseISODate(from).getTime()) / 86_400_000);
}

/** Questões por dia: leve quando falta muito, uma prova completa na reta final. */
export function dailyTarget(daysLeft: number): number {
  if (daysLeft < 0) return 0;
  if (daysLeft === 0) return 10;
  if (daysLeft > 45) return 10;
  return daysLeft > 21 ? 20 : 30;
}

const simulations = (records: AgendaRecord[]): StudyRecord[] =>
  records
    .filter(isCnhStudy)
    .filter(r => r.topic.startsWith(SIMULATION_PREFIX) && toNumber(r.questions) > 0);

/** Questões respondidas num dia. */
export function questionsOn(records: AgendaRecord[], date: ISODate): number {
  return simulations(records)
    .filter(r => r.date === date)
    .reduce((sum, r) => sum + toNumber(r.questions), 0);
}

export interface Readiness {
  /** Questões consideradas (as mais recentes, até 120). */
  questions: number;
  /** Acertos entre elas, de 0 a 100. */
  accuracy: number;
  level: 'start' | 'building' | 'ready';
}

/** Prontidão pela média dos simulados recentes; na prova, passa quem acerta 70%. */
export function readiness(records: AgendaRecord[]): Readiness {
  let questions = 0;
  let correct = 0;
  for (const r of simulations(records).sort((a, b) => b.date.localeCompare(a.date))) {
    if (questions >= 120) break;
    questions += toNumber(r.questions);
    correct += toNumber(r.correct);
  }
  const accuracy = questions > 0 ? Math.round((correct / questions) * 100) : 0;
  const level = questions < 30 ? 'start' : accuracy >= 80 && questions >= 90 ? 'ready' : 'building';
  return { questions, accuracy, level };
}

/** Assunto para focar hoje: um ainda não praticado ou o de menor acerto. */
export function focusCategory(
  categories: readonly string[],
  stats: readonly CategoryStats[]
): string | undefined {
  const untouched = categories.find(c => !stats.some(s => s.category === c && s.questions > 0));
  if (untouched) return untouched;
  return [...stats]
    .filter(s => s.questions > 0 && categories.includes(s.category))
    .sort((a, b) => a.correct / a.questions - b.correct / b.questions)[0]?.category;
}
