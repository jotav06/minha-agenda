import { useState } from 'react';
import { Card, Field, PageHeader } from '../../components/ui';
import { useAllRecords } from '../../db/repository';
import { WEEKDAYS } from '../../lib/dates';
import { MonthCalendar } from './MonthCalendar';
import { RoutineChecklist } from './RoutineChecklist';

export function AgendaPage() {
  const records = useAllRecords() ?? [];
  const [day, setDay] = useState(() => new Date().getDay());

  return (
    <div className="page">
      <PageHeader title="Agenda" intro="Rotina da semana, compromissos e prazos." />
      <div className="grid-2">
        <Card title="Rotina por dia">
          <Field label="Dia da semana">
            <select value={day} onChange={e => setDay(Number(e.target.value))}>
              {WEEKDAYS.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <RoutineChecklist day={day} records={records} />
        </Card>
        <MonthCalendar records={records} />
      </div>
    </div>
  );
}
