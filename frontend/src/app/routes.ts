import { useEffect, useState } from 'react';
import type { IconName } from '../components/Icon';

export const ROUTES = [
  { id: 'inicio', label: 'Início', icon: 'home' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'treinos', label: 'Treinos', icon: 'dumbbell' },
  { id: 'estudos', label: 'Estudos', icon: 'book' },
  { id: 'progresso', label: 'Progresso', icon: 'trending' },
  { id: 'ferramentas', label: 'Ferramentas', icon: 'grid' },
  { id: 'dados', label: 'Dados', icon: 'database' }
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export type RouteId = (typeof ROUTES)[number]['id'];

/** Atalhos da barra inferior no celular. */
export const MOBILE_ROUTES: RouteId[] = ['inicio', 'agenda', 'treinos', 'estudos', 'ferramentas'];

const isRoute = (value: string): value is RouteId => ROUTES.some(r => r.id === value);

export function routeFromHash(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, '');
  return isRoute(id) ? id : 'inicio';
}

export const hrefFor = (id: RouteId) => `#/${id}`;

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
