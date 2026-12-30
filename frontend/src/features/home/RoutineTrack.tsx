import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../../components/Icon';
import { deleteRecord, saveRecord } from '../../db/repository';
import type { AgendaRecord, Area, TaskRecord } from '../../db/types';
import { weekStart } from '../../lib/dates';
import { areaColors, colorVar, iconOf } from '../../lib/areas';
import { taskKey, taskRecord, type RoutineItem } from '../schedule/routine';
import { formatMinutes, parseTimeRange } from './nextStep';

const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Hora atual em minutos, atualizada a cada minuto (para o marcador "agora"). */
function useNow(): number {
  const [now, setNow] = useState(nowMinutes);
  useEffect(() => {
    const id = setInterval(() => setNow(nowMinutes()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * O dia como uma pista: cada atividade é um passo, na cor da sua área. A linha se
 * preenche conforme os passos são feitos, e o marcador "agora" mostra onde você está.
 */
export function RoutineTrack({
  day,
  items,
  records,
  areas
}: {
  day: number;
  items: readonly RoutineItem[];
  records: AgendaRecord[];
  areas: readonly Area[];
}) {
  const now = useNow();
  const week = weekStart();
  const colors = areaColors(areas);
  const byId = new Map(areas.map(a => [a.id, a]));
  const marks = new Map(
    records.filter((r): r is TaskRecord => r.type === 'task').map(r => [r.id, r])
  );

  if (items.length === 0)
    return <p className="muted">Nada na rotina de hoje. Monte sua semana em Agenda → Rotina.</p>;

  const steps = items.map(item => {
    const id = taskKey(week, day, item.id);
    const mark = marks.get(id);
    const range = parseTimeRange(item.time);
    return {
      item,
      id,
      range,
      done: mark !== undefined && !mark.skipped,
      skipped: mark?.skipped === true
    };
  });
  const doneCount = steps.filter(s => s.done).length;
  const hasTimes = steps.some(s => s.range);
  // O marcador fica antes do primeiro passo que ainda não começou.
  const nowIndex = hasTimes ? steps.findIndex(s => s.range && s.range[0] > now) : -1;
  const markerAt = nowIndex === -1 ? (hasTimes ? steps.length : -1) : nowIndex;

  return (
    <div className="track">
      <div className="track-progress">
        <strong className="num">
          {doneCount}
          <span>/{steps.length}</span>
        </strong>
        <span className="muted">
          {doneCount === steps.length ? 'dia completo!' : 'passos de hoje'}
        </span>
        <span className="track-bar" aria-hidden="true">
          <span style={{ width: `${String(Math.round((doneCount / steps.length) * 100))}%` }} />
        </span>
      </div>
      <ol className="track-steps">
        {steps.map((step, i) => {
          const { item, id, range, done, skipped } = step;
          const area = item.areaId ? byId.get(item.areaId) : undefined;
          const color = item.areaId ? colors.get(item.areaId) : undefined;
          const live = range !== null && range[0] <= now && now < range[1] && !done && !skipped;
          const late = range !== null && range[1] <= now && !done && !skipped;
          const state = done
            ? 'is-done'
            : skipped
              ? 'is-skipped'
              : live
                ? 'is-now'
                : late
                  ? 'is-late'
                  : '';
          const name = item.time ? `${item.time} — ${item.label}` : item.label;
          return (
            <Fragment key={id}>
              {markerAt === i && <NowMarker now={now} />}
              <li
                className={`track-step ${state}`}
                style={color ? ({ '--area-color': colorVar(color) } as CSSProperties) : undefined}
              >
                <label>
                  <span className="track-time num">
                    {range ? formatMinutes(range[0]) : item.time || '—'}
                  </span>
                  <span className="track-node">
                    <input
                      type="checkbox"
                      aria-label={name}
                      checked={done}
                      onChange={e => {
                        if (e.target.checked) void saveRecord(taskRecord(week, day, item));
                        else void deleteRecord(id);
                      }}
                    />
                    <span className="track-dot" aria-hidden="true">
                      <Icon name={done ? 'check' : area ? iconOf(area) : 'target'} size={16} />
                    </span>
                  </span>
                  <span className="track-body">
                    <strong>{item.label}</strong>
                    <small>
                      {range
                        ? `${formatMinutes(range[0])}–${formatMinutes(range[1])}`
                        : 'sem horário'}
                      {area && ` · ${area.name}`}
                      {skipped && ' · pulada'}
                      {live && ' · agora'}
                    </small>
                  </span>
                </label>
              </li>
            </Fragment>
          );
        })}
        {markerAt === steps.length && <NowMarker now={now} />}
      </ol>
    </div>
  );
}

function NowMarker({ now }: { now: number }) {
  return (
    <li className="track-now" aria-label={`Agora, ${formatMinutes(now)}`}>
      <span className="num">{formatMinutes(now)}</span>
      <span className="track-now-line" aria-hidden="true" />
      <small>você está aqui</small>
    </li>
  );
}
