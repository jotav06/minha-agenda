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
  | EventRecord;

export type RecordType = AgendaRecord['type'];
export type RecordOf<T extends RecordType> = Extract<AgendaRecord, { type: T }>;

export const RECORD_TYPES = [
  'task',
  'workout',
  'study',
  'physical',
  'flashcard',
  'collegeTask',
  'event'
] as const satisfies readonly RecordType[];

export interface Goals {
  workouts: number;
  english: number;
  college: number;
  cnh: number;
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
}

export type SettingKey = keyof SettingsMap;

export interface SettingRow<K extends SettingKey = SettingKey> {
  key: K;
  value: SettingsMap[K];
}
