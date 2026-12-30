import { saveSetting, useSetting } from '../../db/repository';
import type { RoutineItem, Snoozes } from '../../db/types';
import { today } from '../../lib/dates';

/** Quanto "Mais tarde" adia, em minutos. */
export const SNOOZE_MINUTES = 30;

/** Adiamentos de hoje; os de outros dias não valem mais. */
export function todaysSnoozes(saved: Snoozes | undefined, date = today()): Snoozes['items'] {
  return saved?.date === date ? saved.items : {};
}

export function useSnoozes() {
  const items = todaysSnoozes(useSetting('snoozes'));
  return {
    snoozedUntil: (item: RoutineItem) => items[item.id],
    snooze: (item: RoutineItem, until: number) =>
      saveSetting('snoozes', { date: today(), items: { ...items, [item.id]: until } })
  };
}
