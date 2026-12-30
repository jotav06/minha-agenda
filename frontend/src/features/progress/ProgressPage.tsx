import { BarChart } from '../../components/BarChart';
import { Icon } from '../../components/Icon';
import { Ring } from '../../components/Ring';
import { Card, PageHeader } from '../../components/ui';
import { saveSetting, useAllRecords } from '../../db/repository';
import { addDays, formatDate, today, weekStart } from '../../lib/dates';
import { lastSevenDays, percent } from '../../lib/stats';
import { activityCounts, heatmapWeeks, streak } from '../../lib/streak';
import { AreasEditor } from '../areas/AreasEditor';
import { RunProgress } from '../run/RunProgress';
import {
  areaColors,
  areaProgress,
  colorVar,
  formatAmount,
  unitOf,
  useAreas
} from '../../lib/areas';

export function ProgressPage() {
  const records = useAllRecords() ?? [];
  const { areas } = useAreas();
  const week = weekStart();
  const colors = areaColors(areas);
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
        {areas.length === 0 ? (
          <p className="muted">Escolha suas áreas logo abaixo e as metas aparecem aqui.</p>
        ) : (
          <div className="rings">
            {areas.map(area => {
              const value = areaProgress(area, records, week);
              const delta =
                Math.round((value - areaProgress(area, records, addDays(week, -7))) * 10) / 10;
              const unit = unitOf(area);
              const color = colors.get(area.id);
              return (
                <div className="ring-item" key={area.id}>
                  <Ring
                    value={percent(value, area.goal)}
                    color={color && colorVar(color)}
                    label={`${area.name}: ${formatAmount(area, value)} de ${String(area.goal)} ${unit}`}
                  />
                  <strong>{area.name}</strong>
                  <span className="muted">
                    {formatAmount(area, value)}/{area.goal} {unit}
                  </span>
                  <span className={`delta${delta > 0 ? ' up' : delta < 0 ? ' down' : ''}`}>
                    {delta === 0
                      ? 'igual à semana passada'
                      : `${delta > 0 ? '+' : ''}${formatAmount(area, delta)} vs semana passada`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Últimos 7 dias">
        <div className="grid-2">
          <BarChart
            title="Exercícios registrados"
            unit="exercícios"
            data={days.map(d => ({ date: d.date, value: d.workouts }))}
          />
          <BarChart
            title="Minutos dedicados"
            unit="min"
            data={days.map(d => ({ date: d.date, value: d.minutes }))}
          />
        </div>
      </Card>

      <RunProgress records={records} />

      <div className="grid-2">
        <Card title="Sua consistência">
          <Heatmap counts={activityCounts(records)} />
        </Card>
        <Card title="Suas áreas e metas">
          <p className="muted">Ajuste quando quiser; salva na hora.</p>
          <AreasEditor areas={areas} onChange={next => void saveSetting('areas', next)} />
        </Card>
      </div>
    </div>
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
