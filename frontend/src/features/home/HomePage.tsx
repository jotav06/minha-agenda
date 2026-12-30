import type { CSSProperties } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Icon } from '../../components/Icon';
import { Ring } from '../../components/Ring';
import { Card, EmptyState } from '../../components/ui';
import { db } from '../../db/database';
import { useAllRecords, useSetting } from '../../db/repository';
import { formatDate, greeting, longToday, today, weekStart } from '../../lib/dates';
import { percent } from '../../lib/stats';
import { areaProgress, colorOf, colorVar, formatAmount, unitOf, useAreas } from '../../lib/areas';
import { streak } from '../../lib/streak';
import { hrefFor } from '../../app/routes';
import { IS_DEMO } from '../../app/demo';
import { useRoutine } from '../schedule/routine';
import { RoutineTrack } from './RoutineTrack';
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
  const { areas } = useAreas();
  const { routine } = useRoutine();
  const todayIndex = new Date().getDay();
  const week = weekStart();
  const progress = areas.map(area => ({ area, done: areaProgress(area, records, week) }));
  const todayItems = routine[todayIndex] ?? [];
  const days = streak(records);
  const cnhPlan = useSetting('cnhPlan');
  const next = upcoming(records, today(), 14, cnhPlan).slice(0, 4);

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
          <p className="today-nudge">{weeklyNudge(progress)}</p>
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
        {progress.length === 0 ? (
          <EmptyState icon="target">
            Você ainda não escolheu o que acompanhar.{' '}
            <a href={hrefFor('progresso')}>Escolher áreas e metas</a>
          </EmptyState>
        ) : (
          <div className="goal-tiles">
            {progress.map(({ area, done }, index) => (
              <div
                className={`goal-tile${done >= area.goal && area.goal > 0 ? ' is-done' : ''}`}
                key={area.id}
                style={{ '--area-color': colorVar(colorOf(area, index)) } as CSSProperties}
              >
                <Ring
                  className="ring-sm"
                  value={percent(done, area.goal)}
                  color={colorVar(colorOf(area, index))}
                  label={`${area.name}: ${formatAmount(area, done)} de ${String(area.goal)} ${unitOf(area)}`}
                />
                <div className="goal-tile-text">
                  <small>{area.name}</small>
                  <strong className="num">
                    {formatAmount(area, done)}
                    <span>/{area.goal}</span>
                  </strong>
                  <span className="muted">{unitOf(area)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid-2">
        <Card title="Sua pista de hoje" className="track-card">
          <RoutineTrack day={todayIndex} items={todayItems} records={records} areas={areas} />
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
