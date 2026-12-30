import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { Button, Field } from '../../components/ui';
import { newId, saveRecord } from '../../db/repository';
import type { EventCategory } from '../../db/types';
import { STUDY_AREA, useAreas } from '../../lib/areas';
import { readForm } from '../../lib/forms';
import { today } from '../../lib/dates';
import { planFor } from '../workouts/plans';

export type QuickKind = 'workout' | 'study' | 'event' | 'weight';

const TABS: { id: QuickKind; label: string; icon: IconName }[] = [
  { id: 'workout', label: 'Treino', icon: 'dumbbell' },
  { id: 'study', label: 'Atividade', icon: 'target' },
  { id: 'event', label: 'Compromisso', icon: 'pin' },
  { id: 'weight', label: 'Peso', icon: 'scale' }
];

const CATEGORIES: EventCategory[] = ['Pessoal', 'Faculdade', 'Trabalho', 'Outro'];

const DONE: Record<QuickKind, string> = {
  workout: 'Treino anotado. Mandou bem!',
  study: 'Anotado. Cada minuto conta!',
  event: 'Compromisso na agenda.',
  weight: 'Peso anotado.'
};

/** Folha de registro rápido aberta pelo botão +. Salva sem sair da tela atual. */
export function QuickSheet({
  onClose,
  onSaved
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { areas } = useAreas();
  const timeAreas = areas.filter(a => a.id !== 'workouts');
  const tabs = TABS.filter(
    t =>
      (t.id !== 'workout' || areas.some(a => a.id === 'workouts')) &&
      (t.id !== 'study' || timeAreas.length > 0)
  );
  const [kind, setKind] = useState<QuickKind>(() => tabs[0]?.id ?? 'event');
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    sheet.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('sheet-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sheet-open');
      previous?.focus();
    };
  }, [onClose]);

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = readForm(e.currentTarget);
    const date = data.text('date') || today();
    if (kind === 'workout') {
      await saveRecord({
        id: newId(),
        type: 'workout',
        date,
        kind: String(new Date().getDay()),
        exercise: data.text('exercise'),
        sets: data.number('sets'),
        reps: data.text('reps')
      });
    } else if (kind === 'study') {
      const areaId = data.text('area');
      const study = STUDY_AREA[areaId];
      const note = data.text('topic');
      const minutes = data.number('minutes');
      if (study)
        await saveRecord({
          id: newId(),
          type: 'study',
          date,
          area: study,
          topic: note || study,
          minutes,
          questions: 0,
          correct: 0
        });
      else
        await saveRecord({
          id: newId(),
          type: 'log',
          date,
          areaId,
          minutes,
          ...(note ? { note } : {})
        });
    } else if (kind === 'event') {
      await saveRecord({
        id: newId(),
        type: 'event',
        date,
        title: data.text('title'),
        category: data.text('category') as EventCategory
      });
    } else {
      const waist = data.text('waist');
      await saveRecord({
        id: newId(),
        type: 'physical',
        date,
        weight: data.number('weight'),
        waist: waist ? Number(waist) : null
      });
    }
    onSaved(DONE[kind]);
  }

  const plan = planFor(new Date().getDay());

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheet}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-title"
        onClick={e => e.stopPropagation()}
      >
        <header className="sheet-header">
          <h2 id="quick-title">O que você quer anotar?</h2>
          <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <a className="sheet-run" href="#/corrida" onClick={onClose}>
          <span className="quick-icon">
            <Icon name="run" />
          </span>
          <span className="menu-text">
            <strong>Iniciar corrida ou caminhada</strong>
            <small>Grava o trajeto com o GPS</small>
          </span>
          <Icon name="chevron" size={18} className="menu-chevron" />
        </a>
        <div
          className="sheet-tabs"
          role="tablist"
          aria-label="Tipo de registro"
          style={{ gridTemplateColumns: `repeat(${String(tabs.length)}, 1fr)` }}
        >
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={kind === tab.id}
              className="sheet-tab"
              onClick={() => setKind(tab.id)}
            >
              <Icon name={tab.icon} />
              {tab.label}
            </button>
          ))}
        </div>

        <form key={kind} className="form" onSubmit={e => void submit(e)}>
          {kind === 'workout' && (
            <>
              <Field label="Exercício">
                {plan.length > 0 ? (
                  <select name="exercise">
                    {plan.map(([name]) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                ) : (
                  <input name="exercise" required maxLength={100} placeholder="Ex.: caminhada" />
                )}
              </Field>
              <div className="form-row">
                <Field label="Séries">
                  <input type="number" name="sets" required min={1} max={30} defaultValue={3} />
                </Field>
                <Field label="Repetições">
                  <input name="reps" required maxLength={100} placeholder="Ex.: 12, 10, 8" />
                </Field>
              </div>
            </>
          )}
          {kind === 'study' && (
            <>
              <div className="form-row">
                <Field label="Área">
                  <select name="area">
                    {timeAreas.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Minutos">
                  <input
                    type="number"
                    name="minutes"
                    required
                    min={1}
                    max={1440}
                    defaultValue={30}
                  />
                </Field>
              </div>
              <Field label="O que você fez? (opcional)">
                <input name="topic" maxLength={200} placeholder="Ex.: capítulo 3" />
              </Field>
            </>
          )}
          {kind === 'event' && (
            <>
              <Field label="Compromisso">
                <input name="title" required maxLength={120} placeholder="Ex.: dentista às 15h" />
              </Field>
              <div className="form-row">
                <Field label="Quando">
                  <input type="date" name="date" required defaultValue={today()} />
                </Field>
                <Field label="Tipo">
                  <select name="category">
                    {CATEGORIES.map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </>
          )}
          {kind === 'weight' && (
            <div className="form-row">
              <Field label="Peso (kg)">
                <input type="number" name="weight" step="0.1" min={1} max={500} required />
              </Field>
              <Field label="Cintura (cm, opcional)">
                <input type="number" name="waist" step="0.1" min={1} max={300} />
              </Field>
            </div>
          )}
          <Button type="submit" className="btn-block">
            <Icon name="check" size={18} /> Salvar
          </Button>
        </form>
      </div>
    </div>
  );
}
