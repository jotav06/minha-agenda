import type { AgendaRecord, Goals } from '../db/types';
import { formatDate } from '../lib/dates';

const SETTING_NAMES: Record<string, string> = {
  goals: 'Metas semanais',
  dashboard41: 'Painel do Início',
  routine: 'Rotina semanal',
  areas: 'Áreas e metas',
  cnhPlan: 'Plano da CNH'
};

function describeSetting(id: string, value: unknown): string {
  const name = SETTING_NAMES[id] ?? id;
  if (id === 'goals' && value && typeof value === 'object') {
    const g = value as Partial<Goals>;
    return `${name}: ${String(g.workouts)} treinos, inglês ${String(g.english)} dias, faculdade ${String(g.college)} min, CNH ${String(g.cnh)} min`;
  }
  if (id === 'routine' && Array.isArray(value)) {
    const total = (value as unknown[][]).reduce(
      (n, day) => n + (Array.isArray(day) ? day.length : 0),
      0
    );
    return `${name}: ${String(total)} atividades`;
  }
  if (id === 'areas' && Array.isArray(value)) {
    const names = (value as { name?: unknown }[])
      .map(a => (typeof a.name === 'string' ? a.name : ''))
      .filter(Boolean);
    return `${name}: ${names.join(', ') || 'nenhuma'}`;
  }
  if (id === 'cnhPlan' && value && typeof value === 'object') {
    const date = (value as { examDate?: unknown }).examDate;
    return typeof date === 'string' ? `${name}: prova em ${formatDate(date)}` : name;
  }
  return name;
}

/** Descrição curta de um item, para a lista de conflitos. */
export function describeItem(
  collection: 'records' | 'settings',
  id: string,
  item: unknown
): string {
  if (collection === 'settings') return describeSetting(id, (item as { value?: unknown }).value);
  const r = item as Partial<AgendaRecord> | null | undefined;
  if (!r?.type) return 'Registro';
  const when = (date?: string) => (date ? ` · ${formatDate(date)}` : '');
  switch (r.type) {
    case 'workout':
      return `Treino: ${r.exercise ?? ''}${when(r.date)}`;
    case 'study':
      return `Estudo de ${r.area ?? ''}: ${r.topic ?? ''}${when(r.date)}`;
    case 'physical':
      return `Medida: ${String(r.weight ?? '')} kg${when(r.date)}`;
    case 'flashcard':
      return `Flashcard: ${r.front ?? ''}`;
    case 'collegeTask':
      return `Prazo: ${r.title ?? ''}${when(r.due)}`;
    case 'event':
      return `Compromisso: ${r.title ?? ''}${when(r.date)}`;
    case 'task':
      return `Rotina: ${r.label ?? ''}${r.skipped ? ' (pulada)' : ''}${when(r.date)}`;
    case 'log':
      return `Atividade: ${String(r.minutes ?? '')} min${when(r.date)}`;
    case 'run':
      return `${r.kind === 'walk' ? 'Caminhada' : 'Corrida'}: ${((r.distance ?? 0) / 1000).toFixed(2).replace('.', ',')} km${when(r.date)}`;
  }
}
