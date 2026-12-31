import type { Area, WeeklyRoutine } from '../../db/types';
import { parseTimeRange } from '../home/nextStep';

/**
 * A rotina como arquivo de calendário (iCalendar, RFC 5545): um evento semanal por
 * atividade com horário, com alarme. Importado no Google Agenda ou no calendário do
 * celular, o aviso vem do próprio sistema, mesmo com o app fechado e sem internet.
 */

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const pad = (n: number) => String(n).padStart(2, '0');

/** Data local como 20261231. */
const ymd = (d: Date) => `${String(d.getFullYear())}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/** Hora flutuante (sem fuso): o calendário usa o fuso do aparelho de quem importa. */
const local = (d: Date, minutes: number) =>
  `${ymd(d)}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;

const utcStamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

/** Escapa texto conforme a RFC 5545 (barra, vírgula, ponto e vírgula e quebras). */
export const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

/** Quebra linhas acima de 75 bytes, continuando com um espaço (exigência do formato). */
export function fold(line: string): string {
  const bytes = new TextEncoder();
  if (bytes.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes.encode(current + char).length > limit) {
      parts.push(current);
      current = char;
    } else current += char;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

/** Próxima data (hoje incluído) que cai no dia da semana `day` (0 = domingo). */
export function nextWeekday(day: number, from: Date): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + ((day - d.getDay() + 7) % 7));
  return d;
}

export interface CalendarOptions {
  /** Minutos de antecedência do alarme; `null` para não pôr alarme. */
  alarm: number | null;
  now?: Date;
}

export function routineCalendar(
  routine: WeeklyRoutine,
  areas: readonly Area[],
  { alarm, now = new Date() }: CalendarOptions
): { ics: string; events: number; skipped: number } {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ippo//Rotina//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Ippo · rotina'
  ];
  let events = 0;
  let skipped = 0;
  routine.forEach((items, day) => {
    for (const item of items) {
      const range = parseTimeRange(item.time);
      if (!range) {
        skipped++;
        continue;
      }
      const [start, end] = range;
      const date = nextWeekday(day, now);
      const area = areas.find(a => a.id === item.areaId);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${item.id}-${String(day)}@ippo`,
        `DTSTAMP:${utcStamp(now)}`,
        `DTSTART:${local(date, start)}`,
        `DTEND:${local(date, Math.min(end, 24 * 60 - 1))}`,
        `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[day] ?? 'MO'}`,
        `SUMMARY:${escapeText(item.label)}`,
        ...(area ? [`CATEGORIES:${escapeText(area.name)}`] : []),
        'DESCRIPTION:Da sua rotina no Ippo.'
      );
      if (alarm !== null)
        lines.push(
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeText(item.label)}`,
          `TRIGGER:-PT${String(alarm)}M`,
          'END:VALARM'
        );
      lines.push('END:VEVENT');
      events++;
    }
  });
  lines.push('END:VCALENDAR');
  return { ics: lines.map(fold).join('\r\n') + '\r\n', events, skipped };
}
