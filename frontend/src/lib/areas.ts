import { useSetting } from '../db/repository';
import type {
  AgendaRecord,
  Area,
  AreaColor,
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
  { id: 'corrida', name: 'Corrida', icon: 'run', measure: 'km', goal: 15 },
  { id: 'saude', name: 'Autocuidado', icon: 'heart', measure: 'days', goal: 4 }
];

export const AREA_ICONS: IconName[] = [
  'target',
  'book',
  'dumbbell',
  'flame',
  'run',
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
  minutes: 'min por semana',
  km: 'km por semana'
};

const UNIT: Record<AreaMeasure, string> = { days: 'dias', minutes: 'min', km: 'km' };
export const unitOf = (area: Area) => UNIT[area.measure];

/** Quantidade da área para mostrar: km com uma casa decimal e vírgula; o resto, inteiro. */
export const formatAmount = (area: Area, n: number) =>
  area.measure === 'km'
    ? n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
    : String(Math.round(n));

/** Meta inicial ao criar uma área ou trocar a forma de contar. */
export const DEFAULT_GOAL: Record<AreaMeasure, number> = { days: 3, minutes: 120, km: 15 };

export const AREA_COLORS: AreaColor[] = [
  'lime',
  'orange',
  'sky',
  'violet',
  'pink',
  'teal',
  'amber',
  'coral'
];

export const COLOR_NAME: Record<AreaColor, string> = {
  lime: 'verde-limão',
  orange: 'laranja',
  sky: 'azul',
  violet: 'roxo',
  pink: 'rosa',
  teal: 'verde-água',
  amber: 'amarelo',
  coral: 'coral'
};

const isColor = (value: unknown): value is AreaColor => (AREA_COLORS as unknown[]).includes(value);

/** Cor salva ou, sem ela, a da posição da área na lista. */
export const colorOf = (area: Area, index: number): AreaColor =>
  area.color ?? AREA_COLORS[index % AREA_COLORS.length] ?? 'lime';

/** Variável CSS da cor da área, para usar em `style`. */
export const colorVar = (color: AreaColor) => `var(--area-${color})`;

/** A primeira cor que nenhuma área usa ainda (ou a seguinte, se todas estiverem em uso). */
export function freeColor(areas: readonly Area[]): AreaColor {
  const used = new Set(areas.map(colorOf));
  return (
    AREA_COLORS.find(c => !used.has(c)) ?? AREA_COLORS[areas.length % AREA_COLORS.length] ?? 'lime'
  );
}

/** Mapa área → cor, para quem só tem o id (rotina, corridas). */
export function areaColors(areas: readonly Area[]): Map<string, AreaColor> {
  return new Map(areas.map((a, i) => [a.id, colorOf(a, i)]));
}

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
const STEPS: Record<AreaMeasure, { step: number; max: number }> = {
  days: { step: 1, max: 7 },
  minutes: { step: 30, max: 2400 },
  km: { step: 5, max: 300 }
};
export const goalStep = (measure: AreaMeasure) => STEPS[measure];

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
    const { id, name, icon, measure, goal, color } = raw as Record<string, unknown>;
    if (!isText(id, 80) || !isText(name, 40) || typeof icon !== 'string') continue;
    if (measure !== 'days' && measure !== 'minutes' && measure !== 'km') continue;
    if (areas.some(a => a.id === id)) continue;
    const { max } = goalStep(measure);
    const target = Math.min(max, Math.max(0, Math.round(toNumber(goal))));
    const area: Area = { id, name: name.trim(), icon, measure, goal: target };
    if (isColor(color)) area.color = color;
    areas.push(area);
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

/** O quanto já foi feito na semana para uma área: dias distintos, minutos ou km somados. */
export function areaProgress(area: Area, records: AgendaRecord[], week: ISODate): number {
  const days = new Set<ISODate>();
  let minutes = 0;
  let meters = 0;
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
    else if (r.type === 'run' && r.areaId === area.id) {
      add(r.date, Math.round(toNumber(r.duration) / 60));
      meters += Math.max(0, toNumber(r.distance));
    }
  }
  if (area.measure === 'km') return Math.round(meters / 100) / 10;
  return area.measure === 'days' ? days.size : minutes;
}
