/**
 * Rotina semanal padrão (0 = domingo). Cada item: [horário, atividade].
 * Será editável pela interface numa próxima etapa.
 */
export type RoutineItem = readonly [time: string, label: string];
export type WeeklyRoutine = Readonly<Record<number, readonly RoutineItem[]>>;

export const DEFAULT_ROUTINE: WeeklyRoutine = {
  0: [
    ['Livre', 'Descanso e lazer'],
    ['19:00–19:20', 'Planejamento da semana']
  ],
  1: [
    ['07:10–07:40', 'Peito, tríceps e abdômen'],
    ['08:15–08:40', 'Inglês: vocabulário'],
    ['09:00–19:30', 'Deslocamento, trabalho e retorno'],
    ['20:15–21:15', 'Faculdade: aulas']
  ],
  2: [
    ['07:10–07:40', 'Costas e bíceps'],
    ['08:15–08:40', 'Inglês: listening'],
    ['09:00–19:30', 'Deslocamento, trabalho e retorno'],
    ['20:15–21:15', 'CNH: teoria']
  ],
  3: [
    ['07:10–07:40', 'Pernas'],
    ['08:15–08:40', 'Inglês: gramática'],
    ['09:00–19:30', 'Deslocamento, trabalho e retorno'],
    ['20:15–21:15', 'Faculdade: atividades']
  ],
  4: [
    ['07:10–07:40', 'Descanso do treino'],
    ['08:15–08:40', 'Inglês: áudio e speaking'],
    ['09:00–19:30', 'Deslocamento, trabalho e retorno'],
    ['20:15 em diante', 'Livre ou recuperação opcional']
  ],
  5: [
    ['07:10–07:40', 'Ombros, peito e braços'],
    ['08:15–08:40', 'Inglês: revisão'],
    ['09:00–19:30', 'Deslocamento, trabalho e retorno'],
    ['20:15–21:15', 'Faculdade: revisão']
  ],
  6: [
    ['08:30–09:00', 'Full body e abdômen'],
    ['10:00–11:00', 'CNH: simulado'],
    ['14:00–15:30', 'Faculdade opcional'],
    ['Depois', 'Lazer e descanso']
  ]
};

export function routineFor(day: number): readonly RoutineItem[] {
  return DEFAULT_ROUTINE[day] ?? [];
}

export function routineSize(): number {
  return Object.values(DEFAULT_ROUTINE).reduce((total, items) => total + items.length, 0);
}

/** ID do registro que marca uma atividade da rotina numa semana. */
export function taskKey(week: string, day: number, index: number): string {
  return `${week}:${day}:${index}`;
}
