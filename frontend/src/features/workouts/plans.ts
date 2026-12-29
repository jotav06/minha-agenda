/** Plano de treino por dia da semana (0 = domingo). Cada item: [exercício, prescrição]. */
export type PlanItem = readonly [exercise: string, prescription: string];

export const WORKOUT_PLANS: Readonly<Record<number, readonly PlanItem[]>> = {
  1: [
    ['Aquecimento', '3 min: mobilidade de braços, ombros e punhos'],
    ['Flexão nos pegadores', '3×6–10'],
    ['Flexão fechada nos pegadores', '3×6–10'],
    ['Tríceps acima da cabeça com elástico', '3×10–15'],
    ['Roda abdominal ajoelhado', '2–3×6–12'],
    ['Corda', '30 s ativo + 30 s descanso × 5']
  ],
  2: [
    ['Barra fixa', '3×4–8'],
    ['Remada sentada com elástico', '3×10–15'],
    ['Chin-up (barra supinada)', '2×4–8'],
    ['Rosca bíceps com elástico', '2–3×10–15'],
    ['Corda', '30 s ativo + 30 s descanso × 5']
  ],
  3: [
    ['Agachamento livre', '3×10–15'],
    ['Afundo para trás', '3×8–12 por perna'],
    ['Elevação pélvica', '3×12–20'],
    ['Panturrilha em pé', '2×15–25'],
    ['Caminhada rápida', '5 min']
  ],
  4: [['Descanso', 'Caminhada ou mobilidade leve, opcional']],
  5: [
    ['Desenvolvimento de ombros com elástico', '3×8–15'],
    ['Elevação lateral com elástico', '3×12–20'],
    ['Flexão nos pegadores', '3×6–12'],
    ['Rosca bíceps com elástico', '2×10–15'],
    ['Tríceps acima da cabeça com elástico', '2×10–15'],
    ['Corda', '30 s ativo + 30 s descanso × 5']
  ],
  6: [
    [
      'Circuito por 3 voltas',
      'Agachamento 12–15 → flexão 6–10 → barra fixa 4–6 → remada com elástico 10–15 → roda abdominal 6–10'
    ],
    ['Descanso entre voltas', '60–90 s'],
    ['Cardio leve', '5 min de caminhada ou corda']
  ],
  0: [['Descanso', 'Descanso completo ou caminhada tranquila']]
};

export function planFor(day: number): readonly PlanItem[] {
  return WORKOUT_PLANS[day] ?? [];
}
