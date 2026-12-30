import { useEffect, useState } from 'react';
import type { IconName } from '../components/Icon';

export const ROUTES = [
  { id: 'inicio', label: 'Hoje', icon: 'home' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'progresso', label: 'Progresso', icon: 'trending' },
  { id: 'estudar', label: 'Estudar', icon: 'book' },
  { id: 'mais', label: 'Mais', icon: 'grid' },
  // Telas abertas a partir do "Mais":
  { id: 'corrida', label: 'Corrida', icon: 'run' },
  { id: 'treinos', label: 'Treinos', icon: 'dumbbell' },
  { id: 'estudos', label: 'Diário', icon: 'book' },
  { id: 'dados', label: 'Seus dados', icon: 'database' }
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export type RouteId = (typeof ROUTES)[number]['id'];

/** Itens da navegação principal; o botão + fica no meio da barra do celular. */
export const MAIN_ROUTES: RouteId[] = ['inicio', 'agenda', 'progresso', 'estudar'];

/** Telas que ficam dentro do "Mais": a navegação destaca o "Mais" nelas. */
const UNDER_MORE: ReadonlySet<RouteId> = new Set([
  'mais',
  'corrida',
  'treinos',
  'estudos',
  'dados'
]);
export const navSection = (route: RouteId): RouteId => (UNDER_MORE.has(route) ? 'mais' : route);

/** Endereços das versões anteriores que continuam funcionando. */
const ALIASES: Record<string, RouteId> = { ferramentas: 'mais' };

const isRoute = (value: string): value is RouteId => ROUTES.some(r => r.id === value);

export function routeFromHash(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, '');
  return isRoute(id) ? id : (ALIASES[id] ?? 'inicio');
}

export const hrefFor = (id: RouteId) => `#/${id}`;
export const labelFor = (id: RouteId) => ROUTES.find(r => r.id === id)?.label ?? '';
export const iconFor = (id: RouteId): IconName => ROUTES.find(r => r.id === id)?.icon ?? 'home';

/**
 * Navegação por hash (#/treinos): o GitHub Pages não redireciona caminhos internos
 * de um app de página única, mas o hash funciona offline e em links diretos.
 */
export function useHashRoute(): RouteId {
  const [route, setRoute] = useState(() => routeFromHash(location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(routeFromHash(location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
