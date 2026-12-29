import { useState } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { Button } from '../../components/ui';
import { saveSetting } from '../../db/repository';
import type { Goals } from '../../db/types';
import { today, WEEKDAYS } from '../../lib/dates';
import { DEFAULT_GOALS } from '../../lib/stats';
import { hrefFor } from '../../app/routes';
import { DEFAULT_ROUTINE } from '../schedule/routine';

const GOAL_FIELDS: { key: keyof Goals; label: string; unit: string; step: number; max: number }[] =
  [
    { key: 'workouts', label: 'Treinos', unit: 'por semana', step: 1, max: 7 },
    { key: 'english', label: 'Inglês', unit: 'dias por semana', step: 1, max: 7 },
    { key: 'college', label: 'Faculdade', unit: 'min por semana', step: 30, max: 2400 },
    { key: 'cnh', label: 'CNH', unit: 'min por semana', step: 30, max: 2400 }
  ];

const HIGHLIGHTS: [IconName, string][] = [
  ['target', 'Um próximo passo claro, na hora certa'],
  ['plus', 'Anote treino, estudo ou peso em segundos'],
  ['car', 'Simulados com o banco oficial da CNH'],
  ['cloudOff', 'Funciona offline; seus dados ficam com você']
];

/** Primeiro acesso: apresenta o app, define metas e escolhe a rotina. */
export function Onboarding() {
  const [step, setStep] = useState(0);
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);

  const finish = async (goTo?: 'agenda') => {
    await saveSetting('goals', goals);
    await saveSetting('onboarding', { done: true, date: today() });
    if (goTo) location.hash = hrefFor(goTo);
  };
  const skip = () => void saveSetting('onboarding', { done: true, date: today() });
  const change = (key: keyof Goals, delta: number, max: number) =>
    setGoals(g => ({ ...g, [key]: Math.min(max, Math.max(0, g[key] + delta)) }));

  return (
    <section className="onboarding card" aria-labelledby="onboarding-title">
      <ol className="onboarding-steps" aria-label={`Passo ${String(step + 1)} de 3`}>
        {[0, 1, 2].map(i => (
          <li key={i} className={i <= step ? 'active' : ''} />
        ))}
      </ol>

      {step === 0 && (
        <>
          <h2 id="onboarding-title">Oi! Bora organizar sua semana?</h2>
          <p className="muted">Leva menos de um minuto. Você pode mudar tudo depois.</p>
          <ul className="onboarding-list">
            {HIGHLIGHTS.map(([icon, text]) => (
              <li key={text}>
                <span className="quick-icon">
                  <Icon name={icon} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </>
      )}

      {step === 1 && (
        <>
          <h2 id="onboarding-title">Quais são suas metas?</h2>
          <p className="muted">Comece leve: dá pra subir quando virar hábito.</p>
          <div className="goal-steppers">
            {GOAL_FIELDS.map(({ key, label, unit, step: delta, max }) => (
              <div className="goal-stepper" key={key}>
                <div>
                  <strong>{label}</strong>
                  <small>{unit}</small>
                </div>
                <div className="stepper">
                  <button
                    type="button"
                    aria-label={`Menos ${label}`}
                    onClick={() => change(key, -delta, max)}
                  >
                    −
                  </button>
                  <output aria-live="polite" aria-label={`${label} ${unit}`}>
                    {goals[key]}
                  </output>
                  <button
                    type="button"
                    aria-label={`Mais ${label}`}
                    onClick={() => change(key, delta, max)}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <h2 id="onboarding-title">E a sua rotina?</h2>
          <p className="muted">
            Ela gera o seu próximo passo do dia. Use o modelo abaixo ou monte a sua na Agenda.
          </p>
          <ul className="routine-preview">
            {[1, 2, 6].map(day => (
              <li key={day}>
                <strong>{WEEKDAYS[day]}</strong>
                <span>{(DEFAULT_ROUTINE[day] ?? []).map(i => i.label).join(' · ')}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="onboarding-actions">
        {step < 2 ? (
          <>
            <Button variant="ghost" onClick={step === 0 ? skip : () => setStep(step - 1)}>
              {step === 0 ? 'Pular' : 'Voltar'}
            </Button>
            <Button onClick={() => setStep(step + 1)}>
              {step === 0 ? 'Bora!' : 'Continuar'} <Icon name="chevron" size={18} />
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => void finish('agenda')}>
              Montar a minha
            </Button>
            <Button onClick={() => void finish()}>Usar o modelo</Button>
          </>
        )}
      </div>
    </section>
  );
}
