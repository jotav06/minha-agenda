import { useEffect, useState } from 'react';
import type { IconName } from '../components/Icon';

export const ROUTES = [
  { id: 'inicio', label: 'Hoje', icon: 'home' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'progresso', label: 'Progresso', icon: 'trending' },
  { id: 'mais', label: 'Mais', icon: 'grid' },
  // Módulos: a entrada leva à primeira aba disponível.
  { id: 'treinar', label: 'Treinar', icon: 'dumbbell' },
  { id: 'estudar', label: 'Estudar', icon: 'book' },
  // Abas do módulo Treinar
  { id: 'treinos', label: 'Treinos', icon: 'dumbbell' },
  { id: 'corrida', label: 'Corrida', icon: 'run' },
  // Abas do módulo Estudar
  { id: 'cnh', label: 'CNH', icon: 'car' },
  { id: 'ingles', label: 'Inglês', icon: 'book' },
  { id: 'faculdade', label: 'Faculdade', icon: 'cards' },
  { id: 'flashcards', label: 'Flashcards', icon: 'sparkle' },
  { id: 'estudos', label: 'Diário', icon: 'book' },
  // Telas abertas a partir do "Mais":
  { id: 'dados', label: 'Seus dados', icon: 'database' }
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export type RouteId = (typeof ROUTES)[number]['id'];

export type ModuleId = 'treinar' | 'estudar';

/** Cada módulo agrupa telas de um assunto; as abas aparecem conforme as áreas escolhidas. */
export const MODULES: Record<ModuleId, readonly RouteId[]> = {
  treinar: ['treinos', 'corrida'],
  estudar: ['cnh', 'ingles', 'faculdade', 'flashcards', 'estudos']
};

export const isModule = (id: RouteId): id is ModuleId => id in MODULES;

/** Módulo ao qual uma tela pertence, se pertencer a algum. */
export function moduleOf(route: RouteId): ModuleId | undefined {
  if (isModule(route)) return route;
  return (Object.keys(MODULES) as ModuleId[]).find(m => MODULES[m].includes(route));
}

/** Telas que ficam dentro do "Mais": a navegação destaca o "Mais" nelas. */
const UNDER_MORE: ReadonlySet<RouteId> = new Set(['mais', 'dados']);

/** Item da navegação que fica destacado em cada tela. */
export const navSection = (route: RouteId): RouteId =>
  UNDER_MORE.has(route) ? 'mais' : (moduleOf(route) ?? route);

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
