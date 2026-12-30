import type { AgendaRecord, ISODate } from '../../db/types';
import { addDays, today } from '../../lib/dates';

export interface Upcoming {
  id: string;
  date: ISODate;
  title: string;
  detail: string;
  kind: 'event' | 'deadline';
}

/** Compromissos e prazos pendentes dos próximos `days` dias, em ordem de data. */
export function upcoming(records: AgendaRecord[], now: ISODate = today(), days = 14): Upcoming[] {
  const end = addDays(now, days);
  const items: Upcoming[] = [];
  for (const r of records) {
    if (r.type === 'event' && r.date >= now && r.date <= end)
      items.push({ id: r.id, date: r.date, title: r.title, detail: r.category, kind: 'event' });
    if (r.type === 'collegeTask' && !r.done && r.due >= now && r.due <= end)
      items.push({ id: r.id, date: r.due, title: r.title, detail: r.subject, kind: 'deadline' });
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}
