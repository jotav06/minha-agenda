import { useState, type SubmitEvent } from 'react';
import {
  Button,
  Card,
  DeleteButton,
  EmptyState,
  Field,
  PageHeader,
  Status
} from '../../components/ui';
import { deleteRecord, newId, saveRecord, useRecords } from '../../db/repository';
import { readForm } from '../../lib/forms';
import type { StudyArea } from '../../db/types';
import { formatDate, today } from '../../lib/dates';

const AREAS: StudyArea[] = ['Inglês', 'CNH', 'Faculdade'];
const LINKS = [
  ['Duolingo', 'https://www.duolingo.com/'],
  ['British Council', 'https://learnenglish.britishcouncil.org/'],
  ['BBC Learning English', 'https://www.bbc.co.uk/learningenglish']
] as const;

export function StudiesPage() {
  const history = (useRecords('study') ?? [])
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
  const [error, setError] = useState('');

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readForm(form);
    const questions = data.number('questions');
    const correct = data.number('correct');
    if (correct > questions) {
      setError('Os acertos não podem superar o número de questões.');
      return;
    }
    setError('');
    await saveRecord({
      id: newId(),
      type: 'study',
      date: data.text('date'),
      area: data.text('area') as StudyArea,
      topic: data.text('topic'),
      minutes: data.number('minutes'),
      questions,
      correct,
      notes: data.text('notes')
    });
    (form.elements.namedItem('topic') as HTMLInputElement).value = '';
    (form.elements.namedItem('notes') as HTMLTextAreaElement).value = '';
  }

  return (
    <div className="page">
      <PageHeader
        title="Diário de estudos"
        intro="Cada sessão de inglês, CNH e faculdade, com o tempo que você dedicou."
      />
      <div className="grid-2">
        <Card title="Anotar estudo">
          <form className="form" onSubmit={e => void submit(e)}>
            <div className="form-row">
              <Field label="Data">
                <input type="date" name="date" required defaultValue={today()} />
              </Field>
              <Field label="Área">
                <select name="area">
                  {AREAS.map(a => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Assunto">
              <input
                name="topic"
                required
                maxLength={120}
                placeholder="Ex.: listening, sinalização"
              />
            </Field>
            <div className="form-row">
              <Field label="Duração (min)">
                <input type="number" name="minutes" required min={1} max={600} defaultValue={25} />
              </Field>
              <Field label="Questões (CNH)">
                <input type="number" name="questions" min={0} max={1000} defaultValue={0} />
              </Field>
              <Field label="Acertos (CNH)">
                <input type="number" name="correct" min={0} max={1000} defaultValue={0} />
              </Field>
            </div>
            <Field label="Notas">
              <textarea name="notes" rows={2} maxLength={500} />
            </Field>
            <Button type="submit">Salvar estudo</Button>
            {error && <Status>{error}</Status>}
          </form>
        </Card>
        <Card title="Pra praticar inglês">
          <ul className="list">
            {LINKS.map(([name, url]) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Suas últimas sessões">
        {history.length === 0 ? (
          <EmptyState icon="book">
            Nenhuma sessão ainda. Anote a primeira: até 10 minutos contam.
          </EmptyState>
        ) : (
          <ul className="list">
            {history.map(r => (
              <li key={r.id}>
                <div className="list-main">
                  <strong>
                    {formatDate(r.date)} · {r.area} — {r.topic}
                  </strong>
                  <span className="muted">
                    {r.minutes} min
                    {r.area === 'CNH' && r.questions
                      ? ` · ${r.correct}/${r.questions} acertos`
                      : ''}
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
