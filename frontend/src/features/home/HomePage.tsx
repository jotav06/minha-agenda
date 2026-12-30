import { useLiveQuery } from 'dexie-react-hooks';
import { Icon } from '../../components/Icon';
import { Ring } from '../../components/Ring';
import { Card, EmptyState } from '../../components/ui';
import { db } from '../../db/database';
import { useAllRecords, useSetting } from '../../db/repository';
import { formatDate, greeting, longToday, today, weekStart } from '../../lib/dates';
import { DEFAULT_GOALS, percent, weeklyCounts } from '../../lib/stats';
import { streak } from '../../lib/streak';
import { hrefFor } from '../../app/routes';
import { IS_DEMO } from '../../app/demo';
import { useRoutine } from '../schedule/routine';
import { RoutineChecklist } from '../schedule/RoutineChecklist';
import { upcoming } from './metrics';
import { weeklyNudge } from './nextStep';
import { NextStepCard } from './NextStepCard';
import { Onboarding } from './Onboarding';

/** `undefined` enquanto carrega; `true` se for o primeiro acesso neste aparelho. */
function useFirstRun(hasRecords: boolean | undefined): boolean | undefined {
  const onboarding = useLiveQuery(async () => (await db.settings.get('onboarding')) ?? null, []);
  if (IS_DEMO) return false;
  if (onboarding === undefined || hasRecords === undefined) return undefined;
  return onboarding === null && !hasRecords;
}

export function HomePage() {
  const loaded = useAllRecords();
  const records = loaded ?? [];
  const firstRun = useFirstRun(loaded && loaded.length > 0);
  const goals = { ...DEFAULT_GOALS, ...useSetting('goals') };
  const { routine } = useRoutine();
  const todayIndex = new Date().getDay();
  const counts = weeklyCounts(records, weekStart());
  const todayItems = routine[todayIndex] ?? [];
  const days = streak(records);
  const next = upcoming(records).slice(0, 4);
  const stats = [
    ['Treinos', counts.workouts, goals.workouts, ' dias'],
    ['Inglês', counts.english, goals.english, ' dias'],
    ['Faculdade', counts.college, goals.college, ' min'],
    ['CNH', counts.cnh, goals.cnh, ' min']
  ] as const;

  if (firstRun === undefined) return <div className="page" aria-busy="true" />;
  if (firstRun)
    return (
      <div className="page">
        <Onboarding />
      </div>
    );

  return (
    <div className="page">
      <header className="today-hero">
        <div>
          <p className="eyebrow">{longToday()}</p>
          <h2>{greeting()}</h2>
          <p className="today-nudge">{weeklyNudge(counts, goals)}</p>
        </div>
        {days.current > 0 && (
          <a
            className={`streak-badge${days.activeToday ? '' : ' at-risk'}`}
            href={hrefFor('progresso')}
            aria-label={`${String(days.current)} dias seguidos. Ver progresso`}
          >
            <Icon name="flame" size={22} />
            <strong className="num">{days.current}</strong>
            <small>{days.current === 1 ? 'dia' : 'dias'}</small>
          </a>
        )}
      </header>

      <NextStepCard items={todayItems} records={records} />

      <section aria-labelledby="week-title">
        <div className="section-head">
          <h3 id="week-title" className="section-title">
            Sua semana
          </h3>
          <a className="card-link" href={hrefFor('progresso')}>
            Ver progresso
          </a>
        </div>
        <div className="goal-tiles">
          {stats.map(([label, value, goal, unit]) => (
            <div className={`goal-tile${value >= goal && goal > 0 ? ' is-done' : ''}`} key={label}>
              <Ring
                className="ring-sm"
                value={percent(value, goal)}
                label={`${label}: ${String(value)} de ${String(goal)}${unit}`}
              />
              <div className="goal-tile-text">
                <small>{label}</small>
                <strong className="num">
                  {value}
                  <span>/{goal}</span>
                </strong>
                <span className="muted">{unit.trim()}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2">
        <Card title="Sua rotina hoje">
          <RoutineChecklist day={todayIndex} items={todayItems} records={records} />
        </Card>
        <Card title="Vem aí">
          {next.length === 0 ? (
            <EmptyState icon="calendar">
              Nada nas próximas duas semanas. Use o + pra anotar um compromisso.
            </EmptyState>
          ) : (
            <ul className="list upcoming">
              {next.map(u => (
                <li key={u.id}>
                  <span className={`upcoming-date${u.date === today() ? ' is-today' : ''}`}>
                    {u.date === today() ? 'Hoje' : formatDate(u.date)}
                  </span>
                  <div className="list-main">
                    <strong>{u.title}</strong>
                    <span className="muted">
                      {u.kind === 'deadline' ? `Prazo · ${u.detail}` : u.detail}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <a className="card-link" href={hrefFor('agenda')}>
            Ver agenda completa
          </a>
        </Card>
      </div>
    </div>
  );
}
