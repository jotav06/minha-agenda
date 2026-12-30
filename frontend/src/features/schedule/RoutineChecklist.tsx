import { deleteRecord, saveRecord } from '../../db/repository';
import type { AgendaRecord, TaskRecord } from '../../db/types';
import { weekStart } from '../../lib/dates';
import { taskKey, taskRecord, type RoutineItem } from './routine';

/** Atividades da rotina de um dia, marcadas por semana. Puladas aparecem como tal. */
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
  const marks = new Map(
    records.filter((r): r is TaskRecord => r.type === 'task').map(r => [r.id, r])
  );

  if (items.length === 0) return <p className="muted">Nada na rotina deste dia.</p>;

  return (
    <div>
      {items.map(item => {
        const id = taskKey(week, day, item.id);
        const mark = marks.get(id);
        const checked = mark !== undefined && !mark.skipped;
        const skipped = mark?.skipped === true;
        return (
          <label key={id} className={`check${checked ? ' done' : ''}${skipped ? ' skipped' : ''}`}>
            <input
              type="checkbox"
              checked={checked}
              onChange={e => {
                if (e.target.checked) void saveRecord(taskRecord(week, day, item));
                else void deleteRecord(id);
              }}
            />
            <span>
              {item.time && <strong>{item.time} — </strong>}
              {item.label}
              {skipped && <small className="skipped-tag"> · pulada</small>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
