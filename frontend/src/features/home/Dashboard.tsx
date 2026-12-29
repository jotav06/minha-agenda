import { Card } from '../../components/ui';
import { saveSetting, useSetting } from '../../db/repository';
import type { AgendaRecord, DashboardConfig } from '../../db/types';
import { dashboardMetrics } from './metrics';

const DEFAULT_CONFIG: DashboardConfig = {
  workouts: true,
  study: true,
  weight: true,
  upcoming: true
};
const LABELS: Record<keyof DashboardConfig, string> = {
  workouts: 'Treinos',
  study: 'Estudos',
  weight: 'Peso corporal',
  upcoming: 'Próximos prazos'
};

/** Painel configurável; a escolha fica salva em `dashboard41`, como na versão 4.1. */
export function Dashboard({ records }: { records: AgendaRecord[] }) {
  const config = { ...DEFAULT_CONFIG, ...useSetting('dashboard41') };
  const m = dashboardMetrics(records);
  const metrics: Record<keyof DashboardConfig, string> = {
    workouts: `${m.workouts} treinos registrados`,
    study: `${m.minutes} min de estudo acumulado`,
    weight: m.lastWeight === undefined ? 'Sem registro de peso' : `Último peso: ${m.lastWeight} kg`,
    upcoming: `${m.upcoming} prazos futuros`
  };
  const keys = Object.keys(LABELS) as (keyof DashboardConfig)[];

  return (
    <Card title="Meu painel">
      <div className="toggles">
        {keys.map(key => (
          <label key={key} className="toggle">
            <input
              type="checkbox"
              checked={config[key]}
              onChange={e =>
                void saveSetting('dashboard41', { ...config, [key]: e.target.checked })
              }
            />
            {LABELS[key]}
          </label>
        ))}
      </div>
      <ul className="metrics">
        {keys
          .filter(key => config[key])
          .map(key => (
            <li key={key}>{metrics[key]}</li>
          ))}
      </ul>
    </Card>
  );
}
