import { useState } from 'react';
import { Button, Card, PageHeader, WeekStrip } from '../../components/ui';
import { useAllRecords } from '../../db/repository';
import { weekStart } from '../../lib/dates';
import { MonthCalendar } from './MonthCalendar';
import { useRoutine } from './routine';
import { RoutineChecklist } from './RoutineChecklist';
import { RoutineEditor } from './RoutineEditor';
import { CalendarExport } from '../reminders/CalendarExport';

export function AgendaPage() {
  const records = useAllRecords() ?? [];
  const { routine, isCustom } = useRoutine();
  const [day, setDay] = useState(() => new Date().getDay());
  const [editing, setEditing] = useState(false);
  const week = weekStart();
  // Dias desta semana com alguma atividade da rotina marcada.
  const markedDays = new Set(
    records
      .filter(r => r.type === 'task' && r.id.startsWith(`${week}:`))
      .map(r => (r.type === 'task' ? r.day : -1))
  );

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
          <WeekStrip value={day} onChange={setDay} marks={markedDays} />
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
      <Card title="Rotina no seu calendário">
        <CalendarExport />
      </Card>
    </div>
  );
}
