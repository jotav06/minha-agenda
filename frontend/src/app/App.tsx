import { lazy, Suspense, type ComponentType } from 'react';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui';
import { SyncBadge } from '../sync/SyncBadge';
import { HomePage } from '../features/home/HomePage';
import { IS_DEMO } from './demo';
import { DemoBanner } from './DemoBanner';
import { Toaster } from '../components/Toaster';
import { QuickAdd } from './QuickAdd';
import {
  hrefFor,
  iconFor,
  labelFor,
  MAIN_ROUTES,
  navSection,
  useHashRoute,
  type RouteId
} from './routes';
import { UpdatePrompt } from './UpdatePrompt';
import { useInstallPrompt } from './useInstallPrompt';
import { useThemeSync } from './useTheme';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { getAccount } from '../sync/account';
import { useAutoSync } from '../sync/controller';
import { useReminders } from '../features/reminders/useReminders';

// Só o Início vai no carregamento inicial; as outras telas são baixadas ao abrir
// (e ficam no cache offline). O banco da CNH é baixado só ao abrir o simulado.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

const AgendaPage = page(() => import('../features/schedule/AgendaPage'), 'AgendaPage');
const WorkoutsPage = page(() => import('../features/workouts/WorkoutsPage'), 'WorkoutsPage');
const StudiesPage = page(() => import('../features/studies/StudiesPage'), 'StudiesPage');
const ProgressPage = page(() => import('../features/progress/ProgressPage'), 'ProgressPage');
const LearnPage = page(() => import('../features/learn/LearnPage'), 'LearnPage');
const MorePage = page(() => import('../features/more/MorePage'), 'MorePage');
const RunPage = page(() => import('../features/run/RunPage'), 'RunPage');
const DataPage = page(() => import('../features/data/DataPage'), 'DataPage');

const PAGES: Record<RouteId, ComponentType> = {
  inicio: HomePage,
  agenda: AgendaPage,
  corrida: RunPage,
  treinos: WorkoutsPage,
  estudos: StudiesPage,
  progresso: ProgressPage,
  estudar: LearnPage,
  mais: MorePage,
  dados: DataPage
};

export function App() {
  useThemeSync();
  useAutoSync();
  useReminders();
  const synced = useLiveQuery(async () => !IS_DEMO && (await getAccount(db)) !== undefined, []);
  const route = useHashRoute();
  const { canInstall, install } = useInstallPrompt();
  const Page = PAGES[route];
  const section = navSection(route);

  return (
    <>
      {IS_DEMO && <DemoBanner />}
      <header className="app-bar">
        <div className="app-bar-inner">
          <div className="brand">
            <Logo />
            <div>
              <h1>Ippo</h1>
              <p className="brand-tagline">Um passo de cada vez.</p>
            </div>
          </div>
          <div className="app-bar-actions">
            <SyncBadge />
            <a
              className="icon-button mobile-only"
              href={hrefFor('mais')}
              aria-label="Mais opções"
              aria-current={section === 'mais' ? 'page' : undefined}
            >
              <Icon name="more" size={22} />
            </a>
            {canInstall && !IS_DEMO && (
              <Button
                variant="secondary"
                className="btn-small"
                aria-label="Instalar app"
                onClick={() => void install()}
              >
                <Icon name="download" size={16} />
                <span className="install-label">Instalar</span>
              </Button>
            )}
          </div>
        </div>
        <nav className="top-nav" aria-label="Navegação principal">
          {[...MAIN_ROUTES, 'mais' as const].map(id => (
            <a key={id} href={hrefFor(id)} aria-current={id === section ? 'page' : undefined}>
              <Icon name={iconFor(id)} size={20} />
              {labelFor(id)}
            </a>
          ))}
        </nav>
      </header>

      <main>
        <Suspense fallback={<p className="muted">Carregando…</p>}>
          <Page />
        </Suspense>
      </main>

      <footer>
        v{__APP_VERSION__} ·{' '}
        {IS_DEMO
          ? 'Demonstração · dados fictícios · nada aqui altera seus registros'
          : synced
            ? 'Agenda pessoal · funciona offline · sincronizada com sua conta'
            : 'Agenda pessoal · funciona offline · seus dados ficam neste aparelho'}
      </footer>

      <nav className="bottom-nav" aria-label="Navegação rápida">
        {MAIN_ROUTES.map((id, i) => (
          <a
            key={id}
            href={hrefFor(id)}
            aria-current={id === section ? 'page' : undefined}
            className={i === 2 ? 'after-gap' : undefined}
          >
            <Icon name={iconFor(id)} size={22} />
            {labelFor(id)}
          </a>
        ))}
      </nav>
      <QuickAdd />
      <Toaster />

      <UpdatePrompt />
    </>
  );
}
