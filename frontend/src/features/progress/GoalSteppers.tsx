import type { Area } from '../../db/types';
import { goalStep, MEASURE_LABEL } from '../../lib/areas';

/** Metas com botões − e +: no primeiro acesso, nas áreas e no Progresso. */
export function GoalSteppers({
  areas,
  onChange
}: {
  areas: Area[];
  onChange: (areas: Area[]) => void;
}) {
  if (areas.length === 0) return <p className="muted">Nenhuma área escolhida ainda.</p>;
  return (
    <div className="goal-steppers">
      {areas.map(area => (
        <GoalStepper
          key={area.id}
          area={area}
          onChange={goal => onChange(areas.map(a => (a.id === area.id ? { ...a, goal } : a)))}
        />
      ))}
    </div>
  );
}

export function GoalStepper({ area, onChange }: { area: Area; onChange: (goal: number) => void }) {
  const { step, max } = goalStep(area.measure);
  const unit = MEASURE_LABEL[area.measure];
  const set = (delta: number) => onChange(Math.min(max, Math.max(0, area.goal + delta)));
  return (
    <div className="goal-stepper">
      <div>
        <strong>{area.name}</strong>
        <small>{unit}</small>
      </div>
      <div className="stepper">
        <button type="button" aria-label={`Menos ${area.name}`} onClick={() => set(-step)}>
          −
        </button>
        <output aria-live="polite" aria-label={`${area.name} ${unit}`}>
          {area.goal}
        </output>
        <button type="button" aria-label={`Mais ${area.name}`} onClick={() => set(step)}>
          +
        </button>
      </div>
    </div>
  );
}
