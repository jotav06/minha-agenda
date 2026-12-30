import { BarChart } from '../../components/BarChart';
import { Icon } from '../../components/Icon';
import { Card, PageHeader } from '../../components/ui';
import { saveSetting, useAllRecords, useSetting } from '../../db/repository';
import type { Goals } from '../../db/types';
import { addDays, formatDate, today, weekStart } from '../../lib/dates';
import { DEFAULT_GOALS, lastSevenDays, percent, weeklyCounts } from '../../lib/stats';
import { activityCounts, heatmapWeeks, streak } from '../../lib/streak';
import { GoalSteppers } from './GoalSteppers';

const RINGS: { key: keyof Goals; label: string; unit: string }[] = [
  { key: 'workouts', label: 'Treinos', unit: 'dias' },
  { key: 'english', label: 'Inglês', unit: 'dias' },
  { key: 'college', label: 'Faculdade', unit: 'min' },
  { key: 'cnh', label: 'CNH', unit: 'min' }
];

export function ProgressPage() {
  const records = useAllRecords() ?? [];
  const goals = { ...DEFAULT_GOALS, ...useSetting('goals') };
  const week = weekStart();
  const counts = weeklyCounts(records, week);
  const last = weeklyCounts(records, addDays(week, -7));
  const days = lastSevenDays(records);
  const s = streak(records);

  return (
    <div className="page">
      <PageHeader title="Progresso" intro="Quanto você já andou, e como manter o ritmo." />

      <section className="streak-card" aria-label="Sequência">
        <span className="streak-icon">
          <Icon name="flame" size={30} />
        </span>
        <div>
          <p className="streak-number">
            {s.current} {s.current === 1 ? 'dia seguido' : 'dias seguidos'}
          </p>
          <p className="streak-meta">
            {s.current === 0
              ? 'Comece hoje: qualquer treino, estudo ou atividade da rotina conta.'
              : s.activeToday
                ? `Hoje já conta. Recorde: ${String(s.best)} ${s.best === 1 ? 'dia' : 'dias'}.`
                : 'Faça algo hoje pra não perder a sequência!'}
          </p>
        </div>
      </section>

      <Card title="Metas da semana">
        <div className="rings">
          {RINGS.map(({ key, label, unit }) => {
            const value = counts[key];
            const delta = value - last[key];
            return (
              <div className="ring-item" key={key}>
                <Ring
                  value={percent(value, goals[key])}
                  label={`${label}: ${String(value)} de ${String(goals[key])} ${unit}`}
                />
                <strong>{label}</strong>
                <span className="muted">
                  {value}/{goals[key]} {unit}
                </span>
                <span className={`delta${delta > 0 ? ' up' : delta < 0 ? ' down' : ''}`}>
                  {delta === 0
                    ? 'igual à semana passada'
                    : `${delta > 0 ? '+' : ''}${String(delta)} vs semana passada`}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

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
        <Card title="Sua consistência">
          <Heatmap counts={activityCounts(records)} />
        </Card>
        <Card title="Suas metas">
          <p className="muted">Ajuste quando quiser; salva na hora.</p>
          <GoalSteppers goals={goals} onChange={next => void saveSetting('goals', next)} />
        </Card>
      </div>
    </div>
  );
}

/** Anel de progresso (0–100%). */
function Ring({ value, label }: { value: number; label: string }) {
  const r = 30;
  const length = 2 * Math.PI * r;
  return (
    <svg className="ring" viewBox="0 0 72 72" role="img" aria-label={label}>
      <circle className="ring-track" cx="36" cy="36" r={r} />
      <circle
        className={`ring-value${value >= 100 ? ' complete' : ''}`}
        cx="36"
        cy="36"
        r={r}
        strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.min(100, value) / 100)}
      />
      <text x="36" y="41" textAnchor="middle">
        {value}%
      </text>
    </svg>
  );
}

const WEEKS = 15;

/** Últimas semanas, um quadrado por dia; a cor indica quantas atividades. */
function Heatmap({ counts }: { counts: Map<string, number> }) {
  const weeks = heatmapWeeks(today(), WEEKS);
  const active = weeks.flat().filter(d => d !== null && (counts.get(d) ?? 0) > 0).length;
  return (
    <>
      <div
        className="heatmap"
        role="img"
        aria-label={`${String(active)} dias com atividade nas últimas ${String(WEEKS)} semanas`}
      >
        {weeks.map((days, w) => (
          <div className="heatmap-week" key={w}>
            {days.map((day, d) => {
              const n = day ? (counts.get(day) ?? 0) : 0;
              const level = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3;
              return (
                <span
                  key={d}
                  className={`heatmap-day level-${String(level)}${day ? '' : ' empty'}`}
                  title={day ? `${formatDate(day)}: ${String(n)} atividade(s)` : undefined}
                />
              );
            })}
          </div>
        ))}
      </div>
      <p className="muted heatmap-legend">
        {active} dias ativos nas últimas {WEEKS} semanas. Descanso também faz parte.
      </p>
    </>
  );
}
