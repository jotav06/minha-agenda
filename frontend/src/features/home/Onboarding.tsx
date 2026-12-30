import { useState } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { Button } from '../../components/ui';
import { saveSetting } from '../../db/repository';
import type { Area } from '../../db/types';
import { today, WEEKDAYS } from '../../lib/dates';
import { iconOf } from '../../lib/areas';
import { AreasEditor } from '../areas/AreasEditor';
import { buildRoutine, sessionMinutes, suggestPlan, type AreaPlan } from '../areas/routineBuilder';
import { EMPTY_ROUTINE } from '../schedule/routine';

const HIGHLIGHTS: [IconName, string][] = [
  ['target', 'Você escolhe o que acompanhar: treino, leitura, violão…'],
  ['calendar', 'Sua semana vira um próximo passo claro, na hora certa'],
  ['bell', 'Lembretes e metas no seu ritmo'],
  ['cloudOff', 'Funciona offline; seus dados ficam com você']
];

const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

/** Primeiro acesso: escolhe as áreas, as metas e monta a semana a partir delas. */
export function Onboarding() {
  const [step, setStep] = useState(0);
  const [areas, setAreas] = useState<Area[]>([]);
  const [plans, setPlans] = useState<Record<string, AreaPlan>>({});

  const planOf = (area: Area): AreaPlan => {
    const saved = plans[area.id];
    return saved ? { ...saved, area } : suggestPlan(area);
  };
  const updatePlan = (area: Area, change: Partial<AreaPlan>) => {
    const next = { ...planOf(area), ...change };
    if (change.days) next.minutes = sessionMinutes(area, change.days.length);
    setPlans({ ...plans, [area.id]: next });
  };

  const done = () => saveSetting('onboarding', { done: true, date: today() });
  async function finish() {
    await saveSetting('areas', areas);
    await saveSetting('routine', buildRoutine(areas.map(planOf)));
    await done();
  }
  async function skip() {
    await saveSetting('areas', []);
    await saveSetting('routine', EMPTY_ROUTINE);
    await done();
  }

  return (
    <section className="onboarding card" aria-labelledby="onboarding-title">
      <ol className="onboarding-steps" aria-label={`Passo ${String(step + 1)} de 3`}>
        {[0, 1, 2].map(i => (
          <li key={i} className={i <= step ? 'active' : ''} />
        ))}
      </ol>

      {step === 0 && (
        <>
          <h2 id="onboarding-title">Oi! Bora montar a sua semana?</h2>
          <p className="muted">Leva um minuto. Você pode mudar tudo depois.</p>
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
          <h2 id="onboarding-title">O que você quer acompanhar?</h2>
          <p className="muted">
            Toque nas sugestões ou crie as suas. Comece leve: dá pra subir a meta quando virar
            hábito.
          </p>
          <AreasEditor areas={areas} onChange={setAreas} />
        </>
      )}

      {step === 2 && (
        <>
          <h2 id="onboarding-title">Quando cada coisa entra na semana?</h2>
          <p className="muted">
            Escolha os dias e, se quiser, um horário. Isso vira o seu próximo passo do dia e os
            lembretes.
          </p>
          <ul className="plan-list">
            {areas.map(area => {
              const plan = planOf(area);
              return (
                <li key={area.id} className="plan-row">
                  <div className="plan-head">
                    <span className="quick-icon">
                      <Icon name={iconOf(area)} />
                    </span>
                    <strong>{area.name}</strong>
                    <span className="muted">
                      {plan.days.length === 0
                        ? 'sem dia fixo'
                        : `${String(plan.minutes)} min por vez`}
                    </span>
                  </div>
                  <div className="day-toggles" role="group" aria-label={`Dias de ${area.name}`}>
                    {LETTERS.map((letter, day) => {
                      const on = plan.days.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          className="week-day"
                          aria-pressed={on}
                          aria-label={`${area.name} ${WEEKDAYS[day] ?? ''}`}
                          onClick={() =>
                            updatePlan(area, {
                              days: on ? plan.days.filter(d => d !== day) : [...plan.days, day]
                            })
                          }
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                  <label className="plan-time">
                    <span>Horário</span>
                    <input
                      type="time"
                      aria-label={`Horário de ${area.name}`}
                      value={plan.time}
                      onChange={e => updatePlan(area, { time: e.target.value })}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="onboarding-actions">
        <Button variant="ghost" onClick={() => (step === 0 ? void skip() : setStep(step - 1))}>
          {step === 0 ? 'Pular' : 'Voltar'}
        </Button>
        {step < 2 ? (
          <Button disabled={step === 1 && areas.length === 0} onClick={() => setStep(step + 1)}>
            {step === 0 ? 'Bora!' : 'Continuar'} <Icon name="chevron" size={18} />
          </Button>
        ) : (
          <Button onClick={() => void finish()}>
            <Icon name="check" size={18} /> Criar minha semana
          </Button>
        )}
      </div>
    </section>
  );
}
