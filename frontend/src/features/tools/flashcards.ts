import type { FlashcardRecord } from '../../db/types';
import { addDays, today } from '../../lib/dates';

/** Revisão espaçada simples: o usuário escolhe quando rever o cartão. */
export const INTERVALS = [
  ['Rever amanhã', 1],
  ['Lembrei (3 dias)', 3],
  ['Fácil (7 dias)', 7]
] as const;

export function dueCards(cards: FlashcardRecord[], now = today()): FlashcardRecord[] {
  return cards.filter(c => !c.due || c.due <= now).sort((a, b) => a.due.localeCompare(b.due));
}

export function reschedule(card: FlashcardRecord, days: number, now = today()): FlashcardRecord {
  return { ...card, due: addDays(now, days), interval: days };
}
