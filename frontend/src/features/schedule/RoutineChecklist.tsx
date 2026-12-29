import { deleteRecord, saveRecord } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { today, weekStart } from '../../lib/dates';
import { taskKey, type RoutineItem } from './routine';

/** Atividades da rotina de um dia, marcadas por semana. */
export function RoutineChecklist({
  day,
  items,
  records
}: {
  day: number;
  items: readonly RoutineItem[];
  records: AgendaRecord[];
}) {
  const week = weekStart();
  const done = new Set(records.filter(r => r.type === 'task').map(r => r.id));

  if (items.length === 0) return <p className="muted">Nenhuma atividade neste dia.</p>;

  return (
    <div>
      {items.map(({ id: itemId, time, label }) => {
        const id = taskKey(week, day, itemId);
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
              {time && <strong>{time} — </strong>}
              {label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
