import { useSetting } from '../db/repository';
import type {
  AgendaRecord,
  Area,
  AreaMeasure,
  BuiltinAreaId,
  Goals,
  ISODate,
  StudyArea
} from '../db/types';
import type { IconName } from '../components/Icon';
import { isInWeek } from './dates';
import { toNumber } from './forms';

/** Áreas prontas: têm telas próprias (treino guiado, diário de estudos, simulado da CNH). */
export const BUILTIN_AREAS: Record<BuiltinAreaId, Area> = {
  workouts: { id: 'workouts', name: 'Treinos', icon: 'dumbbell', measure: 'days', goal: 5 },
  english: { id: 'english', name: 'Inglês', icon: 'book', measure: 'days', goal: 5 },
  college: { id: 'college', name: 'Faculdade', icon: 'cards', measure: 'minutes', goal: 180 },
  cnh: { id: 'cnh', name: 'CNH', icon: 'car', measure: 'minutes', goal: 120 }
};

/** Áreas antigas guardadas como estudos (Diário de estudos e simulado). */
export const STUDY_AREA: Partial<Record<string, StudyArea>> = {
  english: 'Inglês',
  college: 'Faculdade',
  cnh: 'CNH'
};

export const isBuiltin = (id: string): id is BuiltinAreaId => id in BUILTIN_AREAS;

/** Sugestões do primeiro acesso, além das áreas prontas. */
export const SUGGESTED_AREAS: Area[] = [
  { id: 'leitura', name: 'Leitura', icon: 'book', measure: 'minutes', goal: 120 },
  { id: 'meditacao', name: 'Meditação', icon: 'leaf', measure: 'days', goal: 5 },
  { id: 'programacao', name: 'Programação', icon: 'code', measure: 'minutes', goal: 300 },
  { id: 'musica', name: 'Instrumento', icon: 'music', measure: 'minutes', goal: 120 },
  { id: 'corrida', name: 'Corrida', icon: 'flame', measure: 'days', goal: 3 },
  { id: 'saude', name: 'Autocuidado', icon: 'heart', measure: 'days', goal: 4 }
];

export const AREA_ICONS: IconName[] = [
  'target',
  'book',
  'dumbbell',
  'flame',
  'code',
  'music',
  'leaf',
  'heart',
  'cards',
  'car',
  'sparkle',
  'bolt'
];

export const MEASURE_LABEL: Record<AreaMeasure, string> = {
  days: 'dias por semana',
  minutes: 'min por semana'
};

export const unitOf = (area: Area) => (area.measure === 'days' ? 'dias' : 'min');

export const iconOf = (area: Area): IconName =>
  (AREA_ICONS as string[]).includes(area.icon) ? (area.icon as IconName) : 'target';

/** As quatro áreas das versões anteriores, com as metas que a pessoa já tinha. */
export function legacyAreas(goals?: Partial<Goals>): Area[] {
  return (Object.keys(BUILTIN_AREAS) as BuiltinAreaId[]).map(id => ({
    ...BUILTIN_AREAS[id],
    goal: goals?.[id] ?? BUILTIN_AREAS[id].goal
  }));
}

/** Passo e limite dos botões − e + da meta. */
export const goalStep = (measure: AreaMeasure) =>
  measure === 'days' ? { step: 1, max: 7 } : { step: 30, max: 2400 };

const isText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

/**
 * Valida as áreas salvas (também chegam por backup ou sincronização). Itens inválidos
 * são descartados um a um, para um erro não apagar as outras áreas.
 */
export function parseAreas(value: unknown): Area[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const areas: Area[] = [];
  for (const raw of (value as unknown[]).slice(0, 30)) {
    if (typeof raw !== 'object' || raw === null) continue;
    const { id, name, icon, measure, goal } = raw as Record<string, unknown>;
    if (!isText(id, 80) || !isText(name, 40) || typeof icon !== 'string') continue;
    if (measure !== 'days' && measure !== 'minutes') continue;
    if (areas.some(a => a.id === id)) continue;
    const { max } = goalStep(measure);
    const target = Math.min(max, Math.max(0, Math.round(toNumber(goal))));
    areas.push({ id, name: name.trim(), icon, measure, goal: target });
  }
  return areas;
}

/** Áreas salvas ou, para quem vem das versões anteriores, as quatro antigas. */
export function useAreas(): { areas: Area[]; isCustom: boolean } {
  const saved = parseAreas(useSetting('areas'));
  const goals = useSetting('goals');
  return saved ? { areas: saved, isCustom: true } : { areas: legacyAreas(goals), isCustom: false };
}

export function newAreaId(name: string, taken: readonly Area[]): string {
  const base =
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'area';
  let id = base;
  for (let n = 2; taken.some(a => a.id === id) || isBuiltin(id); n++) id = `${base}-${String(n)}`;
  return id;
}

/** O quanto já foi feito na semana para uma área: dias distintos ou minutos somados. */
export function areaProgress(area: Area, records: AgendaRecord[], week: ISODate): number {
  const days = new Set<ISODate>();
  let minutes = 0;
  const add = (date: ISODate, mins: number) => {
    days.add(date);
    minutes += Math.max(0, toNumber(mins));
  };
  const study = STUDY_AREA[area.id];
  for (const r of records) {
    if (!('date' in r) || !isInWeek(r.date, week)) continue;
    if (r.type === 'log' && r.areaId === area.id) add(r.date, r.minutes);
    else if (r.type === 'task' && !r.skipped && r.areaId === area.id) add(r.date, r.minutes ?? 0);
    else if (r.type === 'workout' && area.id === 'workouts') add(r.date, 0);
    else if (r.type === 'study' && study !== undefined && r.area === study) add(r.date, r.minutes);
  }
  return area.measure === 'days' ? days.size : minutes;
}
