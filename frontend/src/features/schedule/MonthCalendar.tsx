import { useRef, useState, type SubmitEvent } from 'react';
import { Button, Card, Collapsible, DeleteButton, EmptyState, Field } from '../../components/ui';
import { newId, saveRecord } from '../../db/repository';
import { readForm } from '../../lib/forms';
import type { AgendaRecord, EventCategory } from '../../db/types';
import { daysInMonth, formatDate, parseISODate, today } from '../../lib/dates';
import { monthEntries } from './entries';

const CATEGORIES: EventCategory[] = ['Pessoal', 'Faculdade', 'Trabalho', 'Outro'];
const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export function MonthCalendar({ records }: { records: AgendaRecord[] }) {
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [date, setDate] = useState(today);
  const titleRef = useRef<HTMLInputElement>(null);
  const entries = monthEntries(records, month);
  const perDay = new Map<string, number>();
  for (const e of entries) perDay.set(e.date, (perDay.get(e.date) ?? 0) + 1);
  const valid = /^\d{4}-\d{2}$/.test(month);
  const offset = valid ? parseISODate(`${month}-01`).getDay() : 0;

  async function addEvent(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    const title = data.text('title');
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    await saveRecord({
      id: newId(),
      type: 'event',
      date,
      title,
      category: data.text('category') as EventCategory
    });
    form.reset();
    setMonth(date.slice(0, 7));
  }

  return (
    <Card title="Calendário">
      <Field label="Mês">
        <input type="month" value={month} onChange={e => setMonth(e.target.value)} />
      </Field>
      {valid && (
        <div className="calendar">
          {WEEKDAY_INITIALS.map((d, i) => (
            <span key={i} className="calendar-weekday" aria-hidden="true">
              {d}
            </span>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth(month) }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, '0')}`;
            const count = perDay.get(day) ?? 0;
            return (
              <button
                key={day}
                type="button"
                className={`calendar-day${count ? ' marked' : ''}${day === today() ? ' today' : ''}`}
                aria-label={`${formatDate(day)}, ${count} compromisso(s). Usar esta data`}
                aria-pressed={day === date}
                onClick={() => {
                  setDate(day);
                  const details = titleRef.current?.closest('details');
                  if (details) details.open = true;
                  titleRef.current?.focus();
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      )}

      <h4 className="subheading">Compromissos e prazos</h4>
      {entries.length === 0 ? (
        <EmptyState icon="calendar">
          Mês livre por enquanto. Toque em um dia ou no + pra anotar um compromisso.
        </EmptyState>
      ) : (
        <ul className="list">
          {entries.map(e => (
            <li key={e.id}>
              <div className="list-main">
                <strong>
                  {formatDate(e.date)} · {e.title}
                </strong>
                <span className="muted">{e.deletable ? e.detail : `Prazo · ${e.detail}`}</span>
              </div>
              {e.deletable && <DeleteButton record={e.source} label={e.title} />}
            </li>
          ))}
        </ul>
      )}

      <div className="subheading">
        <Collapsible summary="Novo compromisso">
          <form className="form" onSubmit={e => void addEvent(e)}>
            <div className="form-row">
              <Field label="Data">
                <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
              </Field>
              <Field label="Categoria">
                <select name="category">
                  {CATEGORIES.map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Título">
              <input ref={titleRef} name="title" required maxLength={120} />
            </Field>
            <Button type="submit">Adicionar compromisso</Button>
          </form>
        </Collapsible>
      </div>
    </Card>
  );
}
