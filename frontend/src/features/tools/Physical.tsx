import type { SubmitEvent } from 'react';
import { Button, Card, Collapsible, DeleteButton, EmptyState, Field } from '../../components/ui';
import { newId, saveRecord, useRecords } from '../../db/repository';
import { readForm } from '../../lib/forms';
import { formatDate, today } from '../../lib/dates';

export function Physical() {
  const rows = (useRecords('physical') ?? []).sort((a, b) => b.date.localeCompare(a.date));

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    const waist = data.text('waist');
    await saveRecord({
      id: newId(),
      type: 'physical',
      date: data.text('date'),
      weight: data.number('weight'),
      waist: waist ? Number(waist) : null,
      note: data.text('note')
    });
    form.reset();
  }

  return (
    <Card title="Peso e medidas">
      <div className="subheading">
        {rows.length === 0 ? (
          <EmptyState icon="trending">
            Anote seu peso de vez em quando e veja a evolução aqui.
          </EmptyState>
        ) : (
          <ul className="list">
            {rows.map(r => (
              <li key={r.id}>
                <div className="list-main">
                  <strong>
                    {formatDate(r.date)} · {r.weight} kg
                  </strong>
                  {r.waist !== null && <span className="muted">Cintura {r.waist} cm</span>}
                </div>
                <DeleteButton record={r} label={`a medida de ${formatDate(r.date)}`} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="subheading">
        <Collapsible summary="Anotar medida">
          <form className="form" onSubmit={e => void submit(e)}>
            <div className="form-row">
              <Field label="Data">
                <input type="date" name="date" required defaultValue={today()} />
              </Field>
              <Field label="Peso (kg)">
                <input type="number" name="weight" step="0.1" min={1} max={500} required />
              </Field>
              <Field label="Cintura (cm)">
                <input type="number" name="waist" step="0.1" min={1} max={300} />
              </Field>
            </div>
            <Field label="Observação">
              <input name="note" maxLength={160} />
            </Field>
            <Button type="submit">Anotar medida</Button>
          </form>
        </Collapsible>
      </div>
    </Card>
  );
}
