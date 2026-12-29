import { useState } from 'react';
import { Button, Card, Field, PageHeader } from '../../components/ui';
import { useAllRecords } from '../../db/repository';
import { WEEKDAYS } from '../../lib/dates';
import { MonthCalendar } from './MonthCalendar';
import { useRoutine } from './routine';
import { RoutineChecklist } from './RoutineChecklist';
import { RoutineEditor } from './RoutineEditor';

export function AgendaPage() {
  const records = useAllRecords() ?? [];
  const { routine, isCustom } = useRoutine();
  const [day, setDay] = useState(() => new Date().getDay());
  const [editing, setEditing] = useState(false);

  return (
    <div className="page">
      <PageHeader title="Agenda" intro="Sua semana num lugar só: rotina, compromissos e prazos." />
      <div className="grid-2">
        <Card
          title="Sua rotina"
          action={
            !editing && (
              <Button variant="secondary" className="btn-small" onClick={() => setEditing(true)}>
                Editar
              </Button>
            )
          }
        >
          <Field label="Dia da semana">
            <select value={day} onChange={e => setDay(Number(e.target.value))}>
              {WEEKDAYS.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          {editing ? (
            <RoutineEditor
              key={day}
              day={day}
              routine={routine}
              isCustom={isCustom}
              onClose={() => setEditing(false)}
            />
          ) : (
            <>
              <RoutineChecklist day={day} items={routine[day] ?? []} records={records} />
              {!isCustom && (
                <p className="muted">
                  Esta é uma rotina de exemplo. Toque em Editar para montar a sua.
                </p>
              )}
            </>
          )}
        </Card>
        <MonthCalendar records={records} />
      </div>
    </div>
  );
}
