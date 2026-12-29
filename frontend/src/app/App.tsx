import { lazy, Suspense, type ComponentType } from 'react';
import { Button } from '../components/ui';
import { HomePage } from '../features/home/HomePage';
import { IS_DEMO } from './demo';
import { DemoBanner } from './DemoBanner';
import { hrefFor, MOBILE_ROUTES, ROUTES, useHashRoute, type RouteId } from './routes';
import { UpdatePrompt } from './UpdatePrompt';
import { useInstallPrompt } from './useInstallPrompt';
import { useThemeSync } from './useTheme';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { getAccount } from '../sync/account';
import { useAutoSync } from '../sync/controller';

// Só o Início vai no carregamento inicial; as outras telas são baixadas ao abrir
// (e ficam no cache offline). Ferramentas inclui os bancos da CNH.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

const AgendaPage = page(() => import('../features/schedule/AgendaPage'), 'AgendaPage');
const WorkoutsPage = page(() => import('../features/workouts/WorkoutsPage'), 'WorkoutsPage');
const StudiesPage = page(() => import('../features/studies/StudiesPage'), 'StudiesPage');
const ProgressPage = page(() => import('../features/progress/ProgressPage'), 'ProgressPage');
const ToolsPage = page(() => import('../features/tools/ToolsPage'), 'ToolsPage');
const DataPage = page(() => import('../features/data/DataPage'), 'DataPage');

const PAGES: Record<RouteId, ComponentType> = {
  inicio: HomePage,
  agenda: AgendaPage,
  treinos: WorkoutsPage,
  estudos: StudiesPage,
  progresso: ProgressPage,
  ferramentas: ToolsPage,
  dados: DataPage
};

export function App() {
  useThemeSync();
  useAutoSync();
  const synced = useLiveQuery(async () => !IS_DEMO && (await getAccount(db)) !== undefined, []);
  const route = useHashRoute();
  const { canInstall, install } = useInstallPrompt();
  const Page = PAGES[route];

  return (
    <>
      {IS_DEMO && <DemoBanner />}
      <header className="hero">
        <div className="hero-inner">
          <div>
            <small>ROTINA · v{__APP_VERSION__}</small>
            <h1>Minha Agenda</h1>
            <p>Pequenos passos, semana após semana.</p>
          </div>
          {canInstall && !IS_DEMO && (
            <Button variant="secondary" className="btn-small" onClick={() => void install()}>
              Instalar app
            </Button>
          )}
        </div>
      </header>

      <nav className="top-nav" aria-label="Navegação principal">
        {ROUTES.map(r => (
          <a key={r.id} href={hrefFor(r.id)} aria-current={r.id === route ? 'page' : undefined}>
            {r.label}
          </a>
        ))}
      </nav>

      <main>
        <Suspense fallback={<p className="muted">Carregando…</p>}>
          <Page />
        </Suspense>
      </main>

      <footer>
        {IS_DEMO
          ? 'Demonstração · dados fictícios · nada aqui altera seus registros'
          : synced
            ? 'Agenda pessoal · funciona offline · sincronizada com sua conta'
            : 'Agenda pessoal · funciona offline · seus dados ficam neste aparelho'}
      </footer>

      <nav className="bottom-nav" aria-label="Navegação rápida">
        {MOBILE_ROUTES.map(id => {
          const r = ROUTES.find(x => x.id === id);
          if (!r) return null;
          return (
            <a key={id} href={hrefFor(id)} aria-current={id === route ? 'page' : undefined}>
              <span aria-hidden="true">{r.icon}</span>
              {r.label}
            </a>
          );
        })}
      </nav>

      <UpdatePrompt />
    </>
  );
}
