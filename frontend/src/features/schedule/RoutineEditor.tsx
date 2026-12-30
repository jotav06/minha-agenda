import { useState } from 'react';
import { Button } from '../../components/ui';
import { deleteSetting, newId, saveSetting } from '../../db/repository';
import { WEEKDAYS } from '../../lib/dates';
import { useAreas } from '../../lib/areas';
import { cleanDay, moveItem, replaceDay, type RoutineItem, type WeeklyRoutine } from './routine';

/**
 * Edita as atividades de um dia. Monte com `key={day}` para recomeçar o rascunho ao
 * trocar de dia. Marcações já feitas continuam valendo: elas usam o `id` da atividade.
 */
export function RoutineEditor({
  day,
  routine,
  isCustom,
  onClose
}: {
  day: number;
  routine: WeeklyRoutine;
  isCustom: boolean;
  onClose: () => void;
}) {
  const [items, setItems] = useState<RoutineItem[]>(() => routine[day] ?? []);
  const { areas } = useAreas();
  const dayName = WEEKDAYS[day] ?? '';

  const update = (index: number, change: Partial<RoutineItem>) => {
    setItems(items.map((it, i) => (i === index ? { ...it, ...change } : it)));
  };

  async function save() {
    await saveSetting('routine', replaceDay(routine, day, cleanDay(items)));
    onClose();
  }

  async function restoreDefault() {
    if (!confirm('Voltar ao modelo padrão? A rotina de todos os dias será substituída.')) return;
    await deleteSetting('routine');
    onClose();
  }

  return (
    <div className="routine-editor">
      {items.length === 0 && <p className="muted">Nenhuma atividade neste dia.</p>}
      <ol className="routine-rows">
        {items.map((it, index) => (
          <li key={it.id}>
            <input
              aria-label={`Horário da atividade ${String(index + 1)}`}
              placeholder="08:00–09:00"
              maxLength={40}
              value={it.time}
              onChange={e => update(index, { time: e.target.value })}
            />
            <input
              aria-label={`Atividade ${String(index + 1)}`}
              placeholder="Atividade"
              maxLength={120}
              value={it.label}
              onChange={e => update(index, { label: e.target.value })}
            />
            {areas.length > 0 && (
              <select
                aria-label={`Área da atividade ${String(index + 1)}`}
                value={it.areaId ?? ''}
                onChange={e => update(index, { areaId: e.target.value || undefined })}
              >
                <option value="">Sem área</option>
                {areas.map(a => (
                  <option key={a.id} value={a.id}>
                    Conta para {a.name}
                  </option>
                ))}
              </select>
            )}
            <div className="routine-row-actions">
              <Button
                variant="ghost"
                className="btn-small"
                aria-label={`Subir atividade ${String(index + 1)}`}
                disabled={index === 0}
                onClick={() => setItems(moveItem(items, index, -1))}
              >
                ↑
              </Button>
              <Button
                variant="ghost"
                className="btn-small"
                aria-label={`Descer atividade ${String(index + 1)}`}
                disabled={index === items.length - 1}
                onClick={() => setItems(moveItem(items, index, 1))}
              >
                ↓
              </Button>
              <Button
                variant="ghost"
                className="btn-small"
                aria-label={`Remover atividade ${String(index + 1)}`}
                onClick={() => setItems(items.filter((_, i) => i !== index))}
              >
                ✕
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        className="btn-small"
        onClick={() => setItems([...items, { id: newId(), time: '', label: '' }])}
      >
        + Adicionar atividade
      </Button>
      <div className="actions">
        <Button onClick={() => void save()}>Salvar {dayName}</Button>
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        {isCustom && (
          <Button variant="ghost" onClick={() => void restoreDefault()}>
            Voltar ao modelo padrão
          </Button>
        )}
      </div>
    </div>
  );
}
