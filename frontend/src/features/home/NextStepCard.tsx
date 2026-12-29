import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui';
import { saveRecord } from '../../db/repository';
import type { AgendaRecord } from '../../db/types';
import { today, weekStart } from '../../lib/dates';
import { hrefFor } from '../../app/routes';
import { taskKey, type RoutineItem } from '../schedule/routine';
import { formatMinutes, nextStep } from './nextStep';

const nowInMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/** Atualiza a hora a cada minuto para o cartão acompanhar o dia. */
function useMinutes(): number {
  const [minutes, setMinutes] = useState(nowInMinutes);
  useEffect(() => {
    const timer = window.setInterval(() => setMinutes(nowInMinutes()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return minutes;
}

const EYEBROW = {
  now: 'Agora',
  next: 'Próximo passo',
  anytime: 'Quando der',
  late: 'Ficou pra trás'
} as const;

export function NextStepCard({
  items,
  records
}: {
  items: readonly RoutineItem[];
  records: AgendaRecord[];
}) {
  const minutes = useMinutes();
  const day = new Date().getDay();
  const week = weekStart();
  const done = new Set(records.filter(r => r.type === 'task').map(r => r.id));
  const step = nextStep(items, item => done.has(taskKey(week, day, item.id)), minutes);

  if (!('item' in step)) {
    return (
      <section className="next-step next-step-calm" aria-label="Próximo passo">
        <span className="next-step-icon">
          <Icon name={step.status === 'done' ? 'check' : 'sparkle'} size={26} />
        </span>
        <div>
          <p className="next-step-eyebrow">
            {step.status === 'done' ? 'Dia fechado' : 'Dia livre'}
          </p>
          <h2 className="next-step-title">
            {step.status === 'done' ? 'Você fez tudo da rotina de hoje!' : 'Nada na rotina hoje.'}
          </h2>
          <p className="next-step-meta">
            {step.status === 'done'
              ? 'Aproveite o descanso. Amanhã tem mais.'
              : 'Que tal registrar algo com o botão +?'}
          </p>
        </div>
      </section>
    );
  }

  const { item, status, start, pending } = step;
  const when =
    status === 'next' && start !== null ? `Às ${formatMinutes(start)}` : item.time || 'Sem horário';
  const markDone = () =>
    void saveRecord({
      id: taskKey(week, day, item.id),
      type: 'task',
      date: today(),
      day,
      time: item.time,
      label: item.label
    });

  return (
    <section className={`next-step next-step-${status}`} aria-label="Próximo passo">
      <span className="next-step-icon">
        <Icon name={status === 'late' ? 'clock' : 'target'} size={26} />
      </span>
      <div className="next-step-body">
        <p className="next-step-eyebrow">{EYEBROW[status]}</p>
        <h2 className="next-step-title">{item.label}</h2>
        <p className="next-step-meta">
          {when} ·{' '}
          {pending === 1 ? 'última da rotina de hoje' : `${String(pending)} pendentes hoje`}
        </p>
      </div>
      <div className="next-step-actions">
        <Button onClick={markDone}>
          <Icon name="check" size={18} /> Feito!
        </Button>
        <a className="btn btn-ghost" href={hrefFor('agenda')}>
          Ver o dia
        </a>
      </div>
    </section>
  );
}
