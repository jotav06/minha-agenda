import type { SubmitEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Collapsible, Field, ProgressBar } from '../../components/ui';
import { deleteSetting, saveSetting, useSetting } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { formatDate, today } from '../../lib/dates';
import { dailyTarget, daysUntil, focusCategory, questionsOn, readiness } from './plan';
import type { CategoryStats } from './questions';

const READINESS_TEXT = {
  start: 'Faça alguns simulados pra gente medir seu nível.',
  building: 'Ainda não: na prova, passa quem acerta 70%. Siga o plano.',
  ready: 'Você está pronto pra prova. Mantenha o ritmo!'
} as const;

/** Plano até a prova: meta de questões do dia, assunto em foco e prontidão. */
export function CnhPlanPanel({
  records,
  categories,
  stats,
  onStart
}: {
  records: AgendaRecord[];
  categories: readonly string[];
  stats: readonly CategoryStats[];
  onStart: (category: string, size: number) => void;
}) {
  const plan = useSetting('cnhPlan');

  function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get('exam');
    if (typeof value === 'string' && value) void saveSetting('cnhPlan', { examDate: value });
  }

  const dateForm = (label: string) => (
    <form className="plan-date" onSubmit={save}>
      <Field label="Data da prova teórica">
        <input type="date" name="exam" required min={today()} defaultValue={plan?.examDate} />
      </Field>
      <Button type="submit">{label}</Button>
    </form>
  );

  if (!plan)
    return (
      <section className="cnh-plan" aria-label="Plano de estudo">
        <h4>Já marcou a prova?</h4>
        <p className="muted">
          Diga a data e o app monta um plano: quantas questões por dia, em qual assunto focar e
          quando você está pronto.
        </p>
        {dateForm('Criar meu plano')}
      </section>
    );

  const left = daysUntil(plan.examDate);
  const target = dailyTarget(left);
  const doneToday = questionsOn(records, today());
  const focus = focusCategory(categories, stats);
  const ready = readiness(records);
  const remaining = Math.max(0, target - doneToday);

  return (
    <section className="cnh-plan" aria-label="Plano de estudo">
      <div className="cnh-plan-head">
        <div>
          <p className="eyebrow">Plano até a prova</p>
          <h4 className="cnh-plan-title">
            {left > 1
              ? `Faltam ${String(left)} dias`
              : left === 1
                ? 'A prova é amanhã'
                : left === 0
                  ? 'É hoje! Boa prova.'
                  : 'A prova já passou'}
          </h4>
          <p className="muted">{formatDate(plan.examDate)}</p>
        </div>
        {left >= 0 && (
          <div className="cnh-plan-ready">
            <strong className="num">
              {ready.questions > 0 ? `${String(ready.accuracy)}%` : '—'}
            </strong>
            <small>de acertos recentes</small>
          </div>
        )}
      </div>

      {left < 0 ? (
        <p>Como foi? Se precisar refazer, é só marcar a nova data.</p>
      ) : (
        <>
          <p className="muted">{READINESS_TEXT[ready.level]}</p>
          <div className="module-stats-head">
            <span>Questões de hoje</span>
            <strong>
              {Math.min(doneToday, target)}/{target}
            </strong>
          </div>
          <ProgressBar
            value={doneToday}
            goal={target}
            label={`Questões de hoje: ${String(doneToday)} de ${String(target)}`}
          />
          {remaining > 0 ? (
            <>
              {focus && <p className="cnh-plan-focus">Foco de hoje: {focus}</p>}
              <Button
                className="btn-block"
                onClick={() => onStart(focus ?? 'all', Math.max(5, remaining))}
              >
                <Icon name="play" size={18} /> Fazer {Math.max(5, remaining)} questões agora
              </Button>
            </>
          ) : (
            <p className="workout-complete">
              <Icon name="check" size={18} /> Meta de hoje cumprida!
            </p>
          )}
        </>
      )}

      <Collapsible summary="Mudar a data">
        {dateForm('Salvar data')}
        <Button variant="ghost" onClick={() => void deleteSetting('cnhPlan')}>
          Remover o plano
        </Button>
      </Collapsible>
    </section>
  );
}
