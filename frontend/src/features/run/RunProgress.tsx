import { BarChart } from '../../components/BarChart';
import { Card } from '../../components/ui';
import type { AgendaRecord, RunRecord } from '../../db/types';
import { today } from '../../lib/dates';
import { hrefFor } from '../../app/routes';
import { formatDuration, formatKm } from './geo';
import { inMonth, previousMonth, totalsOf, weeklyKm } from './summary';

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
];

/** Corrida e caminhada no Progresso: o mês contra o anterior e os km das últimas semanas. */
export function RunProgress({ records }: { records: AgendaRecord[] }) {
  const runs = records.filter((r): r is RunRecord => r.type === 'run');
  if (runs.length === 0) return null;

  const month = today().slice(0, 7);
  const now = totalsOf(inMonth(runs, month));
  const before = totalsOf(inMonth(runs, previousMonth(month)));
  const diffKm = Math.round((now.meters - before.meters) / 100) / 10;
  const weeks = weeklyKm(runs, 8);
  const monthName = MONTHS[Number(month.slice(5)) - 1] ?? '';

  return (
    <Card
      title="Corrida e caminhada"
      action={
        <a className="card-link" href={hrefFor('corrida')}>
          Ver corridas
        </a>
      }
    >
      <p className="eyebrow">Em {monthName}</p>
      <div className="run-week">
        <div className="run-stat">
          <small>Distância</small>
          <strong className="num">
            {formatKm(now.meters)}
            <span> km</span>
          </strong>
        </div>
        <div className="run-stat">
          <small>Atividades</small>
          <strong className="num">{now.count}</strong>
        </div>
        <div className="run-stat">
          <small>Tempo</small>
          <strong className="num">{formatDuration(now.seconds)}</strong>
        </div>
        <div className="run-stat">
          <small>Calorias</small>
          <strong className="num">
            {now.calories}
            <span> kcal</span>
          </strong>
        </div>
      </div>
      <p className={`delta${diffKm > 0 ? ' up' : diffKm < 0 ? ' down' : ''}`}>
        {before.count === 0
          ? 'Primeiro mês com corridas registradas.'
          : diffKm === 0
            ? 'Mesma distância do mês passado.'
            : `${diffKm > 0 ? '+' : ''}${diffKm.toLocaleString('pt-BR')} km em relação ao mês passado`}
      </p>
      <BarChart
        title="Km por semana (últimas 8, pelo início da semana)"
        unit="km"
        data={weeks.map(w => ({ date: w.week, value: w.km }))}
      />
    </Card>
  );
}
