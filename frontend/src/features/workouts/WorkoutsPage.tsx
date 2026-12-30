import { useEffect, useState, type SubmitEvent } from 'react';
import { Icon } from '../../components/Icon';
import {
  Button,
  Card,
  Collapsible,
  DeleteButton,
  EmptyState,
  Field,
  PageHeader,
  WeekStrip
} from '../../components/ui';
import { deleteRecord, newId, saveRecord, useRecords } from '../../db/repository';
import type { WorkoutRecord } from '../../db/types';
import { readForm } from '../../lib/forms';
import { formatDate, today, WEEKDAYS } from '../../lib/dates';
import { formatClock, useCountdown } from '../tools/useCountdown';
import { groupByDay, guidedId, isRestItem, repsFor, setsFor, toggleSets } from './guided';
import { planFor, type PlanItem } from './plans';

const REST_SECONDS = 90;

export function WorkoutsPage() {
  const records = useRecords('workout') ?? [];
  const todayIndex = new Date().getDay();
  const [day, setDay] = useState(todayIndex);
  const [restKey, setRestKey] = useState(0);
  const plan = planFor(day);
  const isToday = day === todayIndex;
  const date = today();
  const byId = new Map(records.map(r => [r.id, r]));
  const trackable = plan.filter(item => !isRestItem(item));
  const totalSets = trackable.reduce((sum, item) => sum + setsFor(item), 0);
  const doneSets = trackable.reduce(
    (sum, item) => sum + Math.min(setsFor(item), byId.get(guidedId(date, item[0]))?.sets ?? 0),
    0
  );

  async function tap(item: PlanItem, index: number) {
    const [exercise, prescription] = item;
    const id = guidedId(date, exercise);
    const done = byId.get(id)?.sets ?? 0;
    const sets = toggleSets(done, index);
    if (sets === 0) {
      await deleteRecord(id);
      return;
    }
    await saveRecord({
      id,
      type: 'workout',
      date,
      kind: String(day),
      exercise,
      sets,
      reps: repsFor(prescription)
    });
    if (sets > done && sets < setsFor(item)) setRestKey(k => k + 1);
  }

  return (
    <div className="page">
      <PageHeader
        title="Treinos"
        intro="Toque em cada série conforme for fazendo. O descanso começa sozinho."
      />

      <Card
        title={isToday ? 'Treino de hoje' : `Treino de ${WEEKDAYS[day] ?? ''}`}
        action={
          isToday && totalSets > 0 ? (
            <span className="pill">
              {doneSets}/{totalSets} séries
            </span>
          ) : undefined
        }
      >
        <WeekStrip value={day} onChange={setDay} />
        {trackable.length === 0 ? (
          <EmptyState icon="sparkle">
            Dia de descanso. {plan[0]?.[1] ?? 'Recupere as energias.'}
          </EmptyState>
        ) : (
          <>
            {isToday && (
              <div className="progress workout-progress" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ width: `${String(Math.round((doneSets / totalSets) * 100))}%` }}
                />
              </div>
            )}
            {!isToday && <p className="muted">Prévia: as séries são marcadas no dia do treino.</p>}
            <ul className="exercise-list">
              {plan.map(item => {
                const [name, prescription] = item;
                if (isRestItem(item))
                  return (
                    <li key={name} className="exercise exercise-rest">
                      <Icon name="clock" size={18} /> {name}: {prescription}
                    </li>
                  );
                const total = setsFor(item);
                const done = isToday ? (byId.get(guidedId(date, name))?.sets ?? 0) : 0;
                return (
                  <li key={name} className={`exercise${done >= total ? ' exercise-done' : ''}`}>
                    <div className="exercise-text">
                      <strong>{name}</strong>
                      <span className="muted">{prescription}</span>
                    </div>
                    <div className="set-dots" role="group" aria-label={`Séries de ${name}`}>
                      {Array.from({ length: total }, (_, i) => (
                        <button
                          key={i}
                          type="button"
                          className="set-dot"
                          aria-pressed={i < done}
                          aria-label={`${name}: série ${String(i + 1)} de ${String(total)}`}
                          disabled={!isToday}
                          onClick={() => void tap(item, i)}
                        >
                          {i < done ? <Icon name="check" size={16} /> : i + 1}
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            {isToday && totalSets > 0 && doneSets === totalSets && (
              <p className="workout-complete">
                <Icon name="sparkle" size={18} /> Treino completo! Mandou muito.
              </p>
            )}
          </>
        )}
      </Card>

      {restKey > 0 && <RestBar key={restKey} onDone={() => setRestKey(0)} />}

      <div className="grid-2">
        <Card title="Seu histórico">
          <WorkoutHistory records={records} />
        </Card>
        <Card title="Fez algo diferente?">
          <ManualEntry day={day} />
        </Card>
      </div>
    </div>
  );
}

/** Barra fixa com a contagem do descanso; começa sozinha e some ao terminar. */
function RestBar({ onDone }: { onDone: () => void }) {
  const { remaining, start, finished } = useCountdown(REST_SECONDS);
  useEffect(start, [start]);
  useEffect(() => {
    if (!finished) return;
    if ('vibrate' in navigator) navigator.vibrate(200);
    const timer = window.setTimeout(onDone, 1500);
    return () => window.clearTimeout(timer);
  }, [finished, onDone]);

  return (
    <div className="rest-bar" role="timer" aria-live="off" aria-label="Descanso">
      <Icon name="clock" />
      <span>{finished ? 'Bora pra próxima!' : `Descanso ${formatClock(remaining)}`}</span>
      <button type="button" className="rest-skip" onClick={onDone}>
        Pular
      </button>
    </div>
  );
}

function WorkoutHistory({ records }: { records: WorkoutRecord[] }) {
  const days = groupByDay(records).slice(0, 14);
  if (days.length === 0)
    return (
      <EmptyState icon="dumbbell">
        Nenhuma série por aqui ainda. Marque a primeira no treino de hoje!
      </EmptyState>
    );
  return (
    <div className="history-days">
      {days.map((d, i) => (
        <details key={d.date} className="history-day" open={i === 0}>
          <summary>
            <strong>{formatDate(d.date)}</strong>
            <span className="muted">
              {d.records.length} {d.records.length === 1 ? 'exercício' : 'exercícios'} · {d.sets}{' '}
              séries
            </span>
          </summary>
          <ul className="list">
            {d.records.map(r => (
              <li key={r.id}>
                <div className="list-main">
                  <strong>{r.exercise}</strong>
                  <span className="muted">
                    {r.sets} séries · {r.reps} repetições{r.load ? ` · ${r.load}` : ''}
                  </span>
                  {r.notes && <small>{r.notes}</small>}
                </div>
                <DeleteButton record={r} label={r.exercise} />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

/** Registro livre, para exercícios fora do plano ou de outro dia. */
function ManualEntry({ day }: { day: number }) {
  const plan = planFor(day).filter(item => !isRestItem(item));
  const [exercise, setExercise] = useState('');
  const selected = plan.some(([name]) => name === exercise) ? exercise : (plan[0]?.[0] ?? '');

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    const sets = data.number('sets');
    const name = data.text('custom') || selected;
    if (sets < 1 || !name) return;
    await saveRecord({
      id: newId(),
      type: 'workout',
      date: data.text('date'),
      kind: String(day),
      exercise: name,
      sets,
      reps: data.text('reps'),
      load: data.text('load'),
      notes: data.text('notes')
    });
    (form.elements.namedItem('reps') as HTMLInputElement).value = '';
    (form.elements.namedItem('notes') as HTMLTextAreaElement).value = '';
  }

  return (
    <Collapsible summary="Anotar outro exercício">
      <form className="form" onSubmit={e => void submit(e)}>
        <div className="form-row">
          <Field label="Data">
            <input type="date" name="date" required defaultValue={today()} />
          </Field>
          <Field label="Exercício do plano">
            <select value={selected} onChange={e => setExercise(e.target.value)}>
              {plan.map(([name]) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Ou outro exercício (opcional)">
          <input name="custom" maxLength={100} placeholder="Ex.: corrida 5 km" />
        </Field>
        <div className="form-row">
          <Field label="Séries">
            <input type="number" name="sets" required min={1} max={30} defaultValue={3} />
          </Field>
          <Field label="Repetições por série">
            <input name="reps" required maxLength={100} placeholder="Ex.: 10, 9, 8" />
          </Field>
        </div>
        <Field label="Carga ou resistência (opcional)">
          <input name="load" maxLength={100} placeholder="Ex.: elástico médio" />
        </Field>
        <Field label="Observações">
          <textarea name="notes" rows={2} maxLength={500} />
        </Field>
        <Button type="submit">Salvar exercício</Button>
      </form>
    </Collapsible>
  );
}
