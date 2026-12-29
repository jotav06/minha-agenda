/**
 * Modo demonstração: abrir o app com `?demo` usa outro banco (`minha-agenda-demo`),
 * preenchido com dados fictícios. Os dados reais do aparelho não são lidos nem alterados.
 */
export const DEMO_DB_NAME = 'minha-agenda-demo';

export function isDemoSearch(search: string): boolean {
  return new URLSearchParams(search).has('demo');
}

export const IS_DEMO = typeof location !== 'undefined' && isDemoSearch(location.search);

/** Endereço do app com ou sem o modo demonstração, mantendo a tela atual. */
export function demoHref(on: boolean, hash = location.hash): string {
  return `${import.meta.env.BASE_URL}${on ? '?demo' : ''}${hash}`;
}
