import type { AgendaRecord, ISODate } from '../../db/types';

export interface CalendarEntry {
  id: string;
  date: ISODate;
  title: string;
  detail: string;
  /** Compromissos podem ser excluídos na agenda; prazos são gerenciados em Ferramentas. */
  deletable: boolean;
  /** Registro de origem, para excluir e desfazer. */
  source: AgendaRecord;
}

/** Compromissos e prazos de faculdade pendentes de um mês (AAAA-MM), em ordem de data. */
export function monthEntries(records: AgendaRecord[], month: string): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (const r of records) {
    if (r.type === 'event' && r.date.startsWith(month))
      entries.push({
        id: r.id,
        date: r.date,
        title: r.title,
        detail: r.category,
        deletable: true,
        source: r
      });
    if (r.type === 'collegeTask' && !r.done && r.due.startsWith(month))
      entries.push({
        id: r.id,
        date: r.due,
        title: r.title,
        detail: r.subject,
        deletable: false,
        source: r
      });
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}
