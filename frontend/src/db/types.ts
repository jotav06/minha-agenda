/**
 * Formato dos dados no IndexedDB `minha-agenda-v2`, o mesmo das versões 2 a 4.
 * Mudar estes formatos exige migração e compatibilidade com backups antigos.
 */

/** Data local no formato AAAA-MM-DD. */
export type ISODate = string;

export interface TaskRecord {
  type: 'task';
  /** `${início da semana}:${dia}:${id da atividade}`: marca uma atividade da rotina na semana. */
  id: string;
  date: ISODate;
  day: number;
  time: string;
  label: string;
  /** Pulada de propósito ("Pular hoje"): não conta como feita nem para a sequência. */
  skipped?: true;
  /** Atividade ligada a uma área: ao marcar, conta para a meta dela. */
  areaId?: string;
  /** Duração da atividade, quando o horário tem início e fim. */
  minutes?: number;
}

export interface WorkoutRecord {
  type: 'workout';
  id: string;
  date: ISODate;
  /** Dia do plano de treino (0 = domingo), guardado como texto pelo formulário antigo. */
  kind: string;
  exercise: string;
  sets: number;
  reps: string;
  load?: string;
  notes?: string;
}

export type StudyArea = 'Inglês' | 'CNH' | 'Faculdade';

export interface StudyRecord {
  type: 'study';
  id: string;
  date: ISODate;
  area: StudyArea;
  topic: string;
  minutes: number;
  questions: number;
  correct: number;
  notes?: string;
  /** Simulados da CNH: acertos por assunto e questões erradas. */
  cnhBreakdown?: Record<string, { questions: number; correct: number }>;
  cnhMistakeIds?: (string | number)[];
}

export interface PhysicalRecord {
  type: 'physical';
  id: string;
  date: ISODate;
  weight: number;
  waist: number | null;
  note?: string;
}

export interface FlashcardRecord {
  type: 'flashcard';
  id: string;
  front: string;
  back: string;
  due: ISODate;
  interval: number;
}

export interface CollegeTaskRecord {
  type: 'collegeTask';
  id: string;
  title: string;
  subject: string;
  due: ISODate;
  done: boolean;
}

/** Tempo dedicado a uma área criada pela pessoa (ex.: "Leitura", "Violão"). */
export interface LogRecord {
  type: 'log';
  id: string;
  date: ISODate;
  areaId: string;
  minutes: number;
  note?: string;
}

/** Corrida ou caminhada gravada pelo GPS do aparelho. */
export interface RunRecord {
  type: 'run';
  id: string;
  date: ISODate;
  /** Início, em ISO 8601, com hora. */
  startedAt: string;
  kind: 'run' | 'walk';
  /** Metros percorridos. */
  distance: number;
  /** Segundos em movimento (sem as pausas). */
  duration: number;
  /** Segundos do início ao fim, com as pausas. */
  elapsed: number;
  /** Estimativa a partir do peso e da distância. */
  calories: number;
  /** Subida acumulada em metros, quando o aparelho informa a altitude. */
  elevationGain?: number;
  /** Trajeto no formato "encoded polyline" (precisão 5), compacto para sincronizar. */
  route: string;
  /** Segundos de cada quilômetro completo. */
  splits: number[];
  /** Área para a qual a corrida conta. */
  areaId?: string;
  note?: string;
}

export type EventCategory = 'Pessoal' | 'Faculdade' | 'Trabalho' | 'Outro';

export interface EventRecord {
  type: 'event';
  id: string;
  date: ISODate;
  title: string;
  category: EventCategory;
}

export type AgendaRecord =
  | TaskRecord
  | WorkoutRecord
  | StudyRecord
  | PhysicalRecord
  | FlashcardRecord
  | CollegeTaskRecord
  | EventRecord
  | LogRecord
  | RunRecord;

export type RecordType = AgendaRecord['type'];
export type RecordOf<T extends RecordType> = Extract<AgendaRecord, { type: T }>;

export const RECORD_TYPES = [
  'task',
  'workout',
  'study',
  'physical',
  'flashcard',
  'collegeTask',
  'event',
  'log',
  'run'
] as const satisfies readonly RecordType[];

export interface Goals {
  workouts: number;
  english: number;
  college: number;
  cnh: number;
}

/** Áreas prontas, com telas próprias; o `id` é a chave antiga em `Goals`. */
export type BuiltinAreaId = keyof Goals;

/** Como a meta semanal é contada: dias com atividade, minutos ou quilômetros somados. */
export type AreaMeasure = 'days' | 'minutes' | 'km';

/** Cores das áreas; cada tema define o tom de cada uma (`--area-<cor>`). */
export type AreaColor = 'lime' | 'orange' | 'sky' | 'violet' | 'pink' | 'teal' | 'amber' | 'coral';

/** Algo que a pessoa quer acompanhar na semana, com uma meta. */
export interface Area {
  id: string;
  name: string;
  icon: string;
  measure: AreaMeasure;
  goal: number;
  /** Sem cor salva, vale a da posição na lista. */
  color?: AreaColor;
}

export interface CnhPlan {
  examDate: ISODate;
}

export interface ReminderSettings {
  enabled: boolean;
  /** Minutos de antecedência para avisar das atividades da rotina. */
  before: number;
  /** Avisar à noite quando a sequência estiver para acabar. */
  streak: boolean;
}

/** Atividades adiadas hoje ("Mais tarde"): id da atividade → novo início, em minutos. */
export interface Snoozes {
  date: ISODate;
  items: Record<string, number>;
}

export type ThemeChoice = 'system' | 'light' | 'dark';

export interface DashboardConfig {
  workouts: boolean;
  study: boolean;
  weight: boolean;
  upcoming: boolean;
}

/** Uma atividade da rotina semanal. O `id` entra na chave do registro `task`. */
export interface RoutineItem {
  id: string;
  time: string;
  label: string;
  /** Área para a qual a atividade conta, se houver. */
  areaId?: string;
}

/** Sete listas, de domingo (0) a sábado (6). */
export type WeeklyRoutine = RoutineItem[][];

export interface NationalBankSetting {
  source: string;
  questions: unknown[];
}

/** Chaves do store `settings` e o tipo de cada valor. */
export interface SettingsMap {
  goals: Goals;
  theme: ThemeChoice;
  dashboard41: DashboardConfig;
  /** @deprecated Banco importado à mão até a 5.3; hoje o banco oficial vem no app. */
  cnhNationalBankV1: NationalBankSetting;
  /** Primeiro acesso concluído (ou pulado) neste aparelho. Não sincroniza. */
  onboarding: { done: true; date: ISODate };
  /** Rotina editada pelo usuário; sem ela, vale o modelo padrão. */
  routine: WeeklyRoutine;
  /** Áreas acompanhadas; sem elas, valem as quatro áreas antigas com as metas de `goals`. */
  areas: Area[];
  /** Data da prova teórica, para o plano de estudo da CNH. */
  cnhPlan: CnhPlan;
  /** Lembretes deste aparelho (a permissão de notificação é por aparelho). Não sincroniza. */
  reminders: ReminderSettings;
  /** Adiamentos do dia. Não sincroniza. */
  snoozes: Snoozes;
}

export type SettingKey = keyof SettingsMap;

export interface SettingRow<K extends SettingKey = SettingKey> {
  key: K;
  value: SettingsMap[K];
}
