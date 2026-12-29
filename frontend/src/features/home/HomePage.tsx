import { Icon } from '../../components/Icon';
import { Card, ProgressBar } from '../../components/ui';
import { useAllRecords, useSetting } from '../../db/repository';
import { formatDate, greeting, weekStart } from '../../lib/dates';
import { DEFAULT_GOALS, weeklyCounts } from '../../lib/stats';
import { hrefFor } from '../../app/routes';
import { useRoutine } from '../schedule/routine';
import { RoutineChecklist } from '../schedule/RoutineChecklist';
import { Dashboard } from './Dashboard';

export function HomePage() {
  const records = useAllRecords() ?? [];
  const goals = { ...DEFAULT_GOALS, ...useSetting('goals') };
  const { routine } = useRoutine();
  const todayIndex = new Date().getDay();
  const week = weekStart();
  const counts = weeklyCounts(records, week);
  const stats = [
    ['Treinos', counts.workouts, goals.workouts],
    ['Inglês (dias)', counts.english, goals.english],
    ['Faculdade (min)', counts.college, goals.college],
    ['CNH (min)', counts.cnh, goals.cnh]
  ] as const;

  return (
    <div className="page">
      <div className="welcome">
        <div>
          <h2>{greeting()}</h2>
          <p>Semana desde {formatDate(week)} · um dia de cada vez.</p>
        </div>
        <Icon name="sparkle" size={30} />
      </div>

      <div className="stats">
        {stats.map(([label, value, goal]) => (
          <div className="stat" key={label}>
            <small>{label}</small>
            <strong>
              {value}
              <span className="stat-goal">/{goal}</span>
            </strong>
            <ProgressBar
              value={value}
              goal={goal}
              label={`${label}: ${String(value)} de ${String(goal)}`}
            />
          </div>
        ))}
      </div>

      <nav className="quick-actions" aria-label="Atalhos">
        <a href={hrefFor('treinos')}>
          <span className="quick-icon">
            <Icon name="dumbbell" />
          </span>
          Registrar treino
        </a>
        <a href={hrefFor('estudos')}>
          <span className="quick-icon">
            <Icon name="book" />
          </span>
          Registrar estudo
        </a>
        <a href={hrefFor('progresso')}>
          <span className="quick-icon">
            <Icon name="trending" />
          </span>
          Ver progresso
        </a>
      </nav>

      <div className="grid-2">
        <Card title="Hoje">
          <RoutineChecklist day={todayIndex} items={routine[todayIndex] ?? []} records={records} />
        </Card>
        <Dashboard records={records} />
      </div>
    </div>
  );
}
