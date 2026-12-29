import { useEffect, useState } from 'react';

export const ROUTES = [
  { id: 'inicio', label: 'Início', icon: '⌂' },
  { id: 'agenda', label: 'Agenda', icon: '▦' },
  { id: 'treinos', label: 'Treinos', icon: '◉' },
  { id: 'estudos', label: 'Estudos', icon: '✎' },
  { id: 'progresso', label: 'Progresso', icon: '↗' },
  { id: 'ferramentas', label: 'Ferramentas', icon: '✦' },
  { id: 'dados', label: 'Dados', icon: '⇅' }
] as const;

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
