import { deleteRecord, saveRecord } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { today, weekStart } from '../../lib/dates';
import { routineFor, taskKey } from './routine';

/** Atividades da rotina de um dia, marcadas por semana. */
export function RoutineChecklist({ day, records }: { day: number; records: AgendaRecord[] }) {
  const week = weekStart();
  const done = new Set(records.filter(r => r.type === 'task').map(r => r.id));

  return (
    <div>
      {routineFor(day).map(([time, label], index) => {
        const id = taskKey(week, day, index);
        const checked = done.has(id);
        return (
          <label key={id} className={`check${checked ? ' done' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={e => {
                if (e.target.checked)
                  void saveRecord({ id, type: 'task', date: today(), day, time, label });
                else void deleteRecord(id);
              }}
            />
            <span>
              <strong>{time}</strong> — {label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
