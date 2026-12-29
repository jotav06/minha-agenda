import { useState, type SubmitEvent } from 'react';
import { Button, Card, DeleteButton, EmptyState, Field, PageHeader } from '../../components/ui';
import { deleteRecord, newId, saveRecord, useRecords } from '../../db/repository';
import { readForm } from '../../lib/forms';
import { formatDate, today, WEEKDAYS } from '../../lib/dates';
import { planFor } from './plans';

export function WorkoutsPage() {
  const history = (useRecords('workout') ?? [])
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
  const [day, setDay] = useState(() => new Date().getDay());
  const [exercise, setExercise] = useState('');
  const plan = planFor(day);
  const selected = plan.some(([name]) => name === exercise) ? exercise : (plan[0]?.[0] ?? '');

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    const sets = data.number('sets');
    if (sets < 1) return;
    await saveRecord({
      id: newId(),
      type: 'workout',
      date: data.text('date'),
      kind: String(day),
      exercise: selected,
      sets,
      reps: data.text('reps'),
      load: data.text('load'),
      notes: data.text('notes')
    });
    // Mantém data, treino e exercício para registrar a próxima série rapidamente.
    (form.elements.namedItem('reps') as HTMLInputElement).value = '';
    (form.elements.namedItem('notes') as HTMLTextAreaElement).value = '';
  }

  return (
    <div className="page">
      <PageHeader
        title="Treinos"
        intro="Registre séries e repetições. O treino sugerido do dia aparece ao lado."
      />
      <div className="grid-2">
        <Card title="Registrar exercício">
          <form className="form" onSubmit={e => void submit(e)}>
            <div className="form-row">
              <Field label="Data">
                <input type="date" name="date" required defaultValue={today()} />
              </Field>
              <Field label="Treino do dia">
                <select value={day} onChange={e => setDay(Number(e.target.value))}>
                  {WEEKDAYS.map((name, i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Exercício">
              <select value={selected} onChange={e => setExercise(e.target.value)}>
                {plan.map(([name]) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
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
        </Card>

        <Card title={`Treino planejado · ${WEEKDAYS[day] ?? ''}`}>
          <ul className="list">
            {plan.map(([name, prescription]) => (
              <li key={name}>
                <div className="list-main">
                  <strong>{name}</strong>
                  <span className="muted">{prescription}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Histórico de exercícios">
        {history.length === 0 ? (
          <EmptyState icon="dumbbell">
            Nenhum exercício registrado ainda. Use o formulário para começar.
          </EmptyState>
        ) : (
          <ul className="list">
            {history.map(r => (
              <li key={r.id}>
                <div className="list-main">
                  <strong>
                    {formatDate(r.date)} · {r.exercise}
                  </strong>
                  <span className="muted">
                    {r.sets} séries · {r.reps} repetições{r.load ? ` · ${r.load}` : ''}
                  </span>
                  {r.notes && <small>{r.notes}</small>}
                </div>
                <DeleteButton onConfirm={() => void deleteRecord(r.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
