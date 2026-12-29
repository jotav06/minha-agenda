import { useState, type SubmitEvent } from 'react';
import { BarChart } from '../../components/BarChart';
import { Button, Card, Field, PageHeader, ProgressBar, Status } from '../../components/ui';
import { saveSetting, useAllRecords, useSetting } from '../../db/repository';
import type { Goals } from '../../db/types';
import { weekStart } from '../../lib/dates';
import { DEFAULT_GOALS, lastSevenDays, weeklyCounts } from '../../lib/stats';
import { routineSize, useRoutine } from '../schedule/routine';

const GOAL_FIELDS: { key: keyof Goals; label: string; max: number }[] = [
  { key: 'workouts', label: 'Treinos por semana (dias)', max: 7 },
  { key: 'english', label: 'Inglês por semana (dias)', max: 7 },
  { key: 'college', label: 'Faculdade (min/semana)', max: 3000 },
  { key: 'cnh', label: 'CNH (min/semana)', max: 3000 }
];

export function ProgressPage() {
  const records = useAllRecords() ?? [];
  const saved = useSetting('goals');
  const { routine } = useRoutine();
  const goals = { ...DEFAULT_GOALS, ...saved };
  const counts = weeklyCounts(records, weekStart());
  const days = lastSevenDays(records);
  const [message, setMessage] = useState('');

  const rows = [
    ['Treinos', counts.workouts, goals.workouts, 'dias'],
    ['Inglês', counts.english, goals.english, 'dias'],
    ['Faculdade', counts.college, goals.college, 'min'],
    ['CNH', counts.cnh, goals.cnh, 'min'],
    ['Atividades da rotina', counts.tasks, routineSize(routine), 'marcadas']
  ] as const;

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next = Object.fromEntries(
      GOAL_FIELDS.map(({ key }) => [key, Number(data.get(key))])
    ) as unknown as Goals;
    await saveSetting('goals', next);
    setMessage('Metas salvas.');
  }

  return (
    <div className="page">
      <PageHeader title="Progresso" intro="Quanto você já andou nesta semana e nos últimos dias." />
      <Card title="Últimos 7 dias">
        <div className="grid-2">
          <BarChart
            title="Exercícios registrados"
            unit="exercícios"
            data={days.map(d => ({ date: d.date, value: d.workouts }))}
          />
          <BarChart
            title="Minutos estudados"
            unit="min"
            data={days.map(d => ({ date: d.date, value: d.minutes }))}
          />
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Esta semana">
          <ul className="list">
            {rows.map(([label, value, goal, unit]) => (
              <li key={label} className="progress-row">
                <div className="list-main">
                  <strong>{label}</strong>
                  <span className="muted">
                    {value} / {goal} {unit}
                  </span>
                  <ProgressBar value={value} goal={goal} label={label} />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Suas metas">
          {/* key: recria o formulário com os valores salvos quando eles carregam. */}
          <form key={JSON.stringify(saved)} className="form" onSubmit={e => void submit(e)}>
            {GOAL_FIELDS.map(({ key, label, max }) => (
              <Field key={key} label={label}>
                <input
                  type="number"
                  name={key}
                  min={0}
                  max={max}
                  required
                  defaultValue={goals[key]}
                />
              </Field>
            ))}
            <Button type="submit">Salvar metas</Button>
            {message && <Status>{message}</Status>}
          </form>
        </Card>
      </div>
    </div>
  );
}
