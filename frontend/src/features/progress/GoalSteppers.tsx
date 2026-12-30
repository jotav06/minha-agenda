import type { Goals } from '../../db/types';

const GOAL_FIELDS: { key: keyof Goals; label: string; unit: string; step: number; max: number }[] =
  [
    { key: 'workouts', label: 'Treinos', unit: 'dias por semana', step: 1, max: 7 },
    { key: 'english', label: 'Inglês', unit: 'dias por semana', step: 1, max: 7 },
    { key: 'college', label: 'Faculdade', unit: 'min por semana', step: 30, max: 2400 },
    { key: 'cnh', label: 'CNH', unit: 'min por semana', step: 30, max: 2400 }
  ];

/** Metas com botões − e +: no primeiro acesso e no Progresso. */
export function GoalSteppers({
  goals,
  onChange
}: {
  goals: Goals;
  onChange: (goals: Goals) => void;
}) {
  return (
    <div className="goal-steppers">
      {GOAL_FIELDS.map(({ key, label, unit, step, max }) => {
        const set = (delta: number) =>
          onChange({ ...goals, [key]: Math.min(max, Math.max(0, goals[key] + delta)) });
        return (
          <div className="goal-stepper" key={key}>
            <div>
              <strong>{label}</strong>
              <small>{unit}</small>
            </div>
            <div className="stepper">
              <button type="button" aria-label={`Menos ${label}`} onClick={() => set(-step)}>
                −
              </button>
              <output aria-live="polite" aria-label={`${label} ${unit}`}>
                {goals[key]}
              </output>
              <button type="button" aria-label={`Mais ${label}`} onClick={() => set(step)}>
                +
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
