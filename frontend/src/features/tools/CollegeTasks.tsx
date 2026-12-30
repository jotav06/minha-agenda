import type { SubmitEvent } from 'react';
import { Button, Card, Collapsible, DeleteButton, EmptyState, Field } from '../../components/ui';
import { newId, saveRecord, useRecords } from '../../db/repository';
import { readForm } from '../../lib/forms';
import { formatDate, today } from '../../lib/dates';

export function CollegeTasks() {
  const tasks = (useRecords('collegeTask') ?? []).sort((a, b) => a.due.localeCompare(b.due));

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    await saveRecord({
      id: newId(),
      type: 'collegeTask',
      title: data.text('title'),
      subject: data.text('subject'),
      due: data.text('due'),
      done: false
    });
    form.reset();
  }

  return (
    <Card title="Prazos da faculdade">
      <div className="subheading">
        {tasks.length === 0 ? (
          <EmptyState icon="calendar">Nenhum prazo por enquanto. Aproveite!</EmptyState>
        ) : (
          <ul className="list">
            {tasks.map(t => (
              <li key={t.id}>
                <label className={`check${t.done ? ' done' : ''}`}>
                  <input
                    type="checkbox"
                    checked={t.done}
                    onChange={e => void saveRecord({ ...t, done: e.target.checked })}
                  />
                  <span>
                    <strong>{t.title}</strong> · {t.subject} · {formatDate(t.due)}
                  </span>
                </label>
                <DeleteButton record={t} label={t.title} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="subheading">
        <Collapsible summary="Novo prazo">
          <form className="form" onSubmit={e => void submit(e)}>
            <Field label="Atividade">
              <input name="title" maxLength={120} required />
            </Field>
            <div className="form-row">
              <Field label="Disciplina">
                <input name="subject" maxLength={100} required />
              </Field>
              <Field label="Prazo">
                <input type="date" name="due" required min={today()} />
              </Field>
            </div>
            <Button type="submit">Adicionar tarefa</Button>
          </form>
        </Collapsible>
      </div>
    </Card>
  );
}
