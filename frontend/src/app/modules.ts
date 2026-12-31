import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { Area } from '../db/types';
import { isBuiltin, useAreas } from '../lib/areas';
import { MODULES, type ModuleId, type RouteId } from './routes';

/** Área de corrida ou caminhada: contada em km ou com nome de corrida. */
export const isRunArea = (a: Area) =>
  a.measure === 'km' || a.id === 'corrida' || /corr|caminh/i.test(a.name);

/** Nomes que indicam atividade física (início de palavra, para não pegar "absoluto"). */
const TRAINING_NAME =
  /(^|[\s/-])(trein|academ|muscul|cross|nata|nado|bike|pedal|ciclis|bicicl|futebol|futsal|basquete|v[oô]lei|t[eê]nis|lut|jiu|box|muay|karat|yoga|ioga|pilates|funcional|esporte|exerc|gin[aá]st|dan[cç]|alongam|calistenia|escalad|surf|skate|remo|hidro|abdom|for[cç]a|cardio|spinning|hiit)/i;

/** Área de exercício físico: entra no módulo Treinar. */
export const isTrainingArea = (a: Area) =>
  a.id === 'workouts' || isRunArea(a) || a.icon === 'dumbbell' || TRAINING_NAME.test(a.name);

/**
 * Módulo de cada área. Toda área cai em um: exercício físico vai para Treinar e o resto
 * (estudos, leitura, instrumento, meditação...) vai para Estudar, onde fica o diário.
 */
export const moduleOfArea = (a: Area): ModuleId => (isTrainingArea(a) ? 'treinar' : 'estudar');

/**
 * Quais abas dos módulos aparecem, a partir das áreas escolhidas e do que já foi
 * registrado. Telas escondidas continuam abrindo por link e ficam listadas no "Mais".
 */
export function visibleTabs(areas: readonly Area[], has: { runs: boolean; cards: boolean }) {
  const ids = new Set(areas.map(a => a.id));
  const training = has.runs || areas.some(isTrainingArea);
  const ownStudy = areas.some(a => !isBuiltin(a.id) && moduleOfArea(a) === 'estudar');
  const studies = ids.has('english') || ids.has('college') || ids.has('cnh') || ownStudy;
  const rules: Record<RouteId, boolean> = {} as Record<RouteId, boolean>;
  // Treinos e corrida andam juntos: quem tem um costuma registrar o outro.
  rules.treinos = training;
  rules.corrida = training;
  rules.cnh = ids.has('cnh');
  rules.ingles = ids.has('english');
  rules.faculdade = ids.has('college');
  rules.flashcards = studies || has.cards;
  // O diário é onde aparecem as áreas próprias de estudo.
  rules.estudos = ownStudy;
  return new Set(Object.values(MODULES).flatMap(tabs => tabs.filter(t => rules[t])));
}

export interface Modules {
  /** Abas visíveis de todos os módulos. */
  tabs: ReadonlySet<RouteId>;
  /** Módulos com pelo menos uma aba visível, na ordem da navegação. */
  modules: ModuleId[];
  /** Primeira aba visível de um módulo (ou a primeira dele, se nenhuma estiver visível). */
  firstTab: (module: ModuleId) => RouteId;
}

export function useModules(): Modules {
  const { areas } = useAreas();
  const has = useLiveQuery(
    async () => {
      let runs = false;
      let cards = false;
      await db.records.each(r => {
        const type = (r as { type?: string }).type;
        if (type === 'run') runs = true;
        else if (type === 'flashcard') cards = true;
      });
      return { runs, cards };
    },
    [],
    { runs: false, cards: false }
  );
  const tabs = visibleTabs(areas, has);
  const modules = (Object.keys(MODULES) as ModuleId[]).filter(m =>
    MODULES[m].some(t => tabs.has(t))
  );
  const firstTab = (module: ModuleId): RouteId =>
    MODULES[module].find(t => tabs.has(t)) ?? (MODULES[module][0] as RouteId);
  return { tabs, modules, firstTab };
}

/**
 * Itens da barra inferior do celular: sempre quatro, com o + no meio. Com os dois
 * módulos, a Agenda sai da barra e vira um ícone no topo (continua na lateral do computador).
 */
export function bottomItems(modules: readonly ModuleId[]): RouteId[] {
  if (modules.length >= 2)
    return ['inicio', modules[0] ?? 'treinar', modules[1] ?? 'estudar', 'progresso'];
  if (modules.length === 1) return ['inicio', 'agenda', modules[0] ?? 'treinar', 'progresso'];
  return ['inicio', 'agenda', 'progresso', 'mais'];
}
