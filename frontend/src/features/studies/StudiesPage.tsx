import { useState, type SubmitEvent } from 'react';
import {
  Button,
  Card,
  Chips,
  Collapsible,
  DeleteButton,
  EmptyState,
  Field,
  PageHeader,
  Status
} from '../../components/ui';
import { newId, saveRecord, useRecords } from '../../db/repository';
import { STUDY_AREA, useAreas } from '../../lib/areas';
import type { AgendaRecord } from '../../db/types';
import { readForm } from '../../lib/forms';
import type { StudyArea } from '../../db/types';
import { formatDate, today } from '../../lib/dates';

const STUDY_AREAS: StudyArea[] = ['Inglês', 'CNH', 'Faculdade'];
const LINKS = [
  ['Duolingo', 'https://www.duolingo.com/'],
  ['British Council', 'https://learnenglish.britishcouncil.org/'],
  ['BBC Learning English', 'https://www.bbc.co.uk/learningenglish']
] as const;

interface Entry {
  record: AgendaRecord;
  date: string;
  /** Nome da área de estudo antiga ou id da área própria. */
  key: string;
  area: string;
  title: string;
  detail: string;
  notes?: string;
}

/** Sessões de estudo e tempo nas áreas criadas pela pessoa, num só histórico. */
function useEntries(): Entry[] {
  const studies = useRecords('study') ?? [];
  const logs = useRecords('log') ?? [];
  const { areas } = useAreas();
  const nameOf = (id: string) => areas.find(a => a.id === id)?.name ?? 'Área removida';
  return [
    ...studies.map(r => ({
      record: r,
      date: r.date,
      key: r.area,
      area: r.area,
      title: r.topic,
      detail: `${String(r.minutes)} min${r.area === 'CNH' && r.questions ? ` · ${String(r.correct)}/${String(r.questions)} acertos` : ''}`,
      notes: r.notes
    })),
    ...logs.map(r => ({
      record: r,
      date: r.date,
      key: r.areaId,
      area: nameOf(r.areaId),
      title: r.note ?? '',
      detail: `${String(r.minutes)} min`
    }))
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export function StudiesPage() {
  return (
    <div className="page">
      <PageHeader
        title="Diário"
        intro="Cada sessão, de estudo ou das suas áreas, com o tempo que você dedicou."
      />
      <StudyJournal />
    </div>
  );
}

/**
 * Histórico e formulário de estudo. Com `area`, fica preso a ela (abas Inglês e
 * Faculdade do módulo Estudar); sem, mostra tudo, com filtro.
 */
export function StudyJournal({ area }: { area?: StudyArea }) {
  const entries = useEntries();
  const { areas } = useAreas();
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState('Todas');
  const filter = area ?? chosen;
  const shown = entries.filter(e => filter === 'Todas' || e.key === filter).slice(0, 30);
  const showCnhFields = area === undefined || area === 'CNH';
  const filters = [
    ['Todas', 'Todas'] as const,
    ...areas.filter(a => a.id !== 'workouts').map(a => [STUDY_AREA[a.id] ?? a.id, a.name] as const)
  ];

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
    <>
      <Card title={area ? `Sessões de ${area}` : 'Suas sessões'}>
        {!area && (
          <Chips label="Filtrar por área" value={chosen} onChange={setChosen} options={filters} />
        )}
        {shown.length === 0 ? (
          <EmptyState icon="book">
            Nenhuma sessão ainda. Anote a primeira: até 10 minutos contam.
          </EmptyState>
        ) : (
          <ul className="list">
            {shown.map(e => (
              <li key={e.record.id}>
                <div className="list-main">
                  <strong>
                    {formatDate(e.date)} · {e.area}
                    {e.title && ` — ${e.title}`}
                  </strong>
                  <span className="muted">{e.detail}</span>
                  {e.notes && <small>{e.notes}</small>}
                </div>
                <DeleteButton record={e.record} label={`${e.area}: ${e.title || e.detail}`} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid-2">
        <Card title="Anotar estudo">
          {!area && (
            <p className="muted">
              Para as suas áreas, use o botão + (Atividade) ou marque a rotina.
            </p>
          )}
          <Collapsible summary="Anotar uma sessão" defaultOpen={entries.length === 0}>
            <form className="form" onSubmit={e => void submit(e)}>
              <div className="form-row">
                <Field label="Data">
                  <input type="date" name="date" required defaultValue={today()} />
                </Field>
                {area ? (
                  <input type="hidden" name="area" value={area} />
                ) : (
                  <Field label="Área">
                    <select name="area">
                      {STUDY_AREAS.map(a => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </Field>
                )}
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
                  <input
                    type="number"
                    name="minutes"
                    required
                    min={1}
                    max={600}
                    defaultValue={25}
                  />
                </Field>
                {showCnhFields && (
                  <>
                    <Field label="Questões (CNH)">
                      <input type="number" name="questions" min={0} max={1000} defaultValue={0} />
                    </Field>
                    <Field label="Acertos (CNH)">
                      <input type="number" name="correct" min={0} max={1000} defaultValue={0} />
                    </Field>
                  </>
                )}
              </div>
              <Field label="Notas">
                <textarea name="notes" rows={2} maxLength={500} />
              </Field>
              <Button type="submit">Salvar estudo</Button>
              {error && <Status>{error}</Status>}
            </form>
          </Collapsible>
        </Card>
        {(area === undefined || area === 'Inglês') && (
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
        )}
      </div>
    </>
  );
}
