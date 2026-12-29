import { useLiveQuery } from 'dexie-react-hooks';
import { Card, ProgressBar } from '../../components/ui';
import { db } from '../../db/database';
import { useAllRecords, useSetting } from '../../db/repository';
import { greeting, weekStart } from '../../lib/dates';
import { DEFAULT_GOALS, weeklyCounts } from '../../lib/stats';
import { IS_DEMO } from '../../app/demo';
import { useRoutine } from '../schedule/routine';
import { RoutineChecklist } from '../schedule/RoutineChecklist';
import { Dashboard } from './Dashboard';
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
  const stats = [
    ['Treinos', counts.workouts, goals.workouts, ''],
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
      <div className="welcome">
        <h2>{greeting()}</h2>
        <p>{weeklyNudge(counts, goals)}</p>
      </div>

      <NextStepCard items={todayItems} records={records} />

      <section aria-labelledby="week-title">
        <h3 id="week-title" className="section-title">
          Sua semana
        </h3>
        <div className="stats">
          {stats.map(([label, value, goal, unit]) => (
            <div className={`stat${value >= goal && goal > 0 ? ' stat-done' : ''}`} key={label}>
              <small>{label}</small>
              <strong>
                {value}
                <span className="stat-goal">
                  /{goal}
                  {unit}
                </span>
              </strong>
              <ProgressBar
                value={value}
                goal={goal}
                label={`${label}: ${String(value)} de ${String(goal)}${unit}`}
              />
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2">
        <Card title="Sua rotina hoje">
          <RoutineChecklist day={todayIndex} items={todayItems} records={records} />
        </Card>
        <Dashboard records={records} />
      </div>
    </div>
  );
}
