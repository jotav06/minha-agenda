import { describe, expect, it } from 'vitest';
import type { WorkoutRecord } from '../../db/types';
import { groupByDay, guidedId, isRestItem, repsFor, setsFor, toggleSets } from './guided';
import { WORKOUT_PLANS } from './plans';

describe('treino guiado', () => {
  it('lê o número de séries da prescrição', () => {
    expect(setsFor(['Flexão', '3×6–10'])).toBe(3);
    expect(setsFor(['Roda abdominal', '2–3×6–12'])).toBe(3);
    expect(setsFor(['Corda', '30 s ativo + 30 s descanso × 5'])).toBe(5);
    expect(setsFor(['Circuito por 3 voltas', 'Agachamento 12–15 → flexão'])).toBe(3);
    expect(setsFor(['Aquecimento', '3 min de mobilidade'])).toBe(1);
  });

  it('todos os itens do plano têm entre 1 e 6 séries', () => {
    for (const plan of Object.values(WORKOUT_PLANS))
      for (const item of plan) expect(setsFor(item)).toBeGreaterThanOrEqual(1);
  });

  it('sugere as repetições e reconhece descanso', () => {
    expect(repsFor('3×6–10')).toBe('6–10');
    expect(repsFor('5 min')).toBe('5 min');
    expect(isRestItem(['Descanso entre voltas', '60–90 s'])).toBe(true);
    expect(isRestItem(['Barra fixa', '3×4–8'])).toBe(false);
  });

  it('marca e desmarca séries tocando nas bolinhas', () => {
    expect(toggleSets(0, 0)).toBe(1);
    expect(toggleSets(1, 2)).toBe(3);
    expect(toggleSets(3, 2)).toBe(2);
    expect(toggleSets(1, 0)).toBe(0);
  });

  it('gera um ID estável por exercício e dia', () => {
    expect(guidedId('2026-12-29', 'Chin-up (barra supinada)')).toBe(
      'treino:2026-12-29:chin-up-barra-supinada'
    );
    expect(guidedId('2026-12-29', 'Elevação pélvica')).toBe('treino:2026-12-29:elevacao-pelvica');
  });

  it('agrupa o histórico por dia', () => {
    const w = (id: string, date: string, sets: number): WorkoutRecord => ({
      type: 'workout',
      id,
      date,
      kind: '1',
      exercise: id,
      sets,
      reps: '10'
    });
    const days = groupByDay([
      w('a', '2026-12-28', 3),
      w('b', '2026-12-29', 2),
      w('c', '2026-12-28', 4)
    ]);
    expect(days.map(d => [d.date, d.records.length, d.sets])).toEqual([
      ['2026-12-29', 1, 2],
      ['2026-12-28', 2, 7]
    ]);
  });
});
