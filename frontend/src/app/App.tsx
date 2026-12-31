import { lazy, Suspense, useEffect, useRef, type ComponentType } from 'react';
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
  isModule,
  labelFor,
  MODULES,
  moduleOf,
  navSection,
  useHashRoute,
  type RouteId
} from './routes';
import { bottomItems, useModules } from './modules';
import { APP_NAME, SIGNATURE } from './brand';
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
const CnhPage = page(() => import('../features/learn/StudyPages'), 'CnhPage');
const EnglishPage = page(() => import('../features/learn/StudyPages'), 'EnglishPage');
const CollegePage = page(() => import('../features/learn/StudyPages'), 'CollegePage');
const FlashcardsPage = page(() => import('../features/learn/StudyPages'), 'FlashcardsPage');
const MorePage = page(() => import('../features/more/MorePage'), 'MorePage');
const RunPage = page(() => import('../features/run/RunPage'), 'RunPage');
const DataPage = page(() => import('../features/data/DataPage'), 'DataPage');

/** Telas de cada endereço; as entradas dos módulos (treinar, estudar) abrem a primeira aba. */
const PAGES: Record<Exclude<RouteId, 'treinar' | 'estudar'>, ComponentType> = {
  inicio: HomePage,
  agenda: AgendaPage,
  progresso: ProgressPage,
  mais: MorePage,
  treinos: WorkoutsPage,
  corrida: RunPage,
  cnh: CnhPage,
  ingles: EnglishPage,
  faculdade: CollegePage,
  flashcards: FlashcardsPage,
  estudos: StudiesPage,
  dados: DataPage
};

export function App() {
  useThemeSync();
  useAutoSync();
  useReminders();
  const synced = useLiveQuery(async () => !IS_DEMO && (await getAccount(db)) !== undefined, []);
  const route = useHashRoute();
  const { canInstall, install } = useInstallPrompt();
  const { tabs, modules, firstTab } = useModules();
  const current = isModule(route) ? firstTab(route) : route;
  const Page = PAGES[current as keyof typeof PAGES];
  const section = navSection(route);
  const module = moduleOf(route);
  const bottom = bottomItems(modules);
  const sideItems: RouteId[] = ['inicio', 'agenda', ...modules, 'progresso', 'mais'];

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
            {!bottom.includes('agenda') && (
              <a
                className="icon-button mobile-only"
                href={hrefFor('agenda')}
                aria-label="Agenda"
                aria-current={section === 'agenda' ? 'page' : undefined}
              >
                <Icon name="calendar" size={22} />
              </a>
            )}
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
          {sideItems.map(id => (
            <div key={id} className="nav-group">
              <a href={hrefFor(id)} aria-current={id === section ? 'page' : undefined}>
                <Icon name={iconFor(id)} size={20} />
                {labelFor(id)}
              </a>
              {isModule(id) && (
                <div className="nav-sub">
                  {MODULES[id]
                    .filter(t => tabs.has(t))
                    .map(t => (
                      <a
                        key={t}
                        href={hrefFor(t)}
                        aria-current={t === current ? 'page' : undefined}
                      >
                        {labelFor(t)}
                      </a>
                    ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </header>

      <main>
        {module && (
          <ModuleTabs
            label={`Seções de ${labelFor(module)}`}
            items={MODULES[module].filter(t => tabs.has(t) || t === current)}
            current={current}
          />
        )}
        <Suspense fallback={<p className="muted">Carregando…</p>}>
          <Page />
        </Suspense>
      </main>

      <footer>
        <span className="signature">
          {APP_NAME} v{__APP_VERSION__} · {SIGNATURE}
        </span>
        <span>
          {IS_DEMO
            ? 'Demonstração · dados fictícios · nada aqui altera seus registros'
            : synced
              ? 'Funciona offline · sincronizado com sua conta'
              : 'Funciona offline · seus dados ficam neste aparelho'}
        </span>
      </footer>

      <nav className="bottom-nav" aria-label="Navegação rápida">
        {bottom.map((id, i) => (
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

/** Abas de um módulo. No celular elas podem não caber: a faixa rola até a aba aberta. */
function ModuleTabs({
  label,
  items,
  current
}: {
  label: string;
  items: readonly RouteId[];
  current: RouteId;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    // Só a rolagem lateral da faixa: scrollIntoView também mexeria na página.
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [current]);
  return (
    <nav ref={ref} className="module-tabs" aria-label={label}>
      {items.map(t => (
        <a key={t} href={hrefFor(t)} aria-current={t === current ? 'page' : undefined}>
          <Icon name={iconFor(t)} size={18} />
          {labelFor(t)}
        </a>
      ))}
    </nav>
  );
}
