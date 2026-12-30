import { useState, type CSSProperties, type SubmitEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Chips, Field } from '../../components/ui';
import type { Area, AreaMeasure } from '../../db/types';
import {
  AREA_COLORS,
  AREA_ICONS,
  BUILTIN_AREAS,
  COLOR_NAME,
  colorOf,
  colorVar,
  DEFAULT_GOAL,
  freeColor,
  goalStep,
  iconOf,
  isBuiltin,
  newAreaId,
  SUGGESTED_AREAS
} from '../../lib/areas';
import { GoalStepper } from '../progress/GoalSteppers';

const SUGGESTIONS: Area[] = [...Object.values(BUILTIN_AREAS), ...SUGGESTED_AREAS];
const MEASURES = [
  ['days', 'Dias'],
  ['minutes', 'Minutos'],
  ['km', 'Km']
] as const;

/**
 * Escolhe e ajusta o que acompanhar: sugestões com um toque, áreas próprias com nome,
 * ícone, forma de contar e meta. Controlado: quem usa decide quando salvar.
 */
export function AreasEditor({
  areas,
  onChange
}: {
  areas: Area[];
  onChange: (areas: Area[]) => void;
}) {
  const [measure, setMeasure] = useState<AreaMeasure>('minutes');
  const has = (id: string) => areas.some(a => a.id === id);
  const update = (id: string, change: Partial<Area>) =>
    onChange(areas.map(a => (a.id === id ? { ...a, ...change } : a)));
  const toggle = (area: Area) =>
    onChange(
      has(area.id)
        ? areas.filter(a => a.id !== area.id)
        : [...areas, { ...area, color: freeColor(areas) }]
    );

  function create(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('area-name') as HTMLInputElement;
    const name = input.value.trim();
    if (!name) return;
    const id = newAreaId(name, areas);
    const goal = DEFAULT_GOAL[measure];
    const color = freeColor(areas);
    onChange([
      ...areas,
      { id, name, icon: measure === 'km' ? 'run' : 'target', measure, goal, color }
    ]);
    input.value = '';
  }

  const nextColor = (area: Area, index: number) => {
    const i = AREA_COLORS.indexOf(colorOf(area, index));
    return AREA_COLORS[(i + 1) % AREA_COLORS.length] ?? 'lime';
  };

  const nextIcon = (area: Area) => {
    const i = AREA_ICONS.indexOf(iconOf(area));
    return AREA_ICONS[(i + 1) % AREA_ICONS.length] ?? 'target';
  };

  return (
    <div className="areas-editor">
      <div className="area-suggestions" role="group" aria-label="Sugestões">
        {SUGGESTIONS.map(area => (
          <button
            key={area.id}
            type="button"
            className="area-chip"
            aria-pressed={has(area.id)}
            onClick={() => toggle(area)}
          >
            <Icon name={has(area.id) ? 'check' : iconOf(area)} size={16} />
            {area.name}
          </button>
        ))}
      </div>

      <form className="area-create" onSubmit={create}>
        <Field label="Criar uma área sua">
          <input name="area-name" maxLength={40} placeholder="Ex.: Violão, Espanhol, Yoga" />
        </Field>
        <Chips label="Contar por" options={MEASURES} value={measure} onChange={setMeasure} />
        <Button type="submit" variant="secondary">
          <Icon name="plus" size={18} /> Adicionar
        </Button>
      </form>

      {areas.length > 0 && (
        <ul className="area-list">
          {areas.map((area, index) => (
            <li
              key={area.id}
              className="area-row"
              style={{ '--area-color': colorVar(colorOf(area, index)) } as CSSProperties}
            >
              <div className="area-look">
                <button
                  type="button"
                  className="area-icon"
                  aria-label={`Trocar o ícone de ${area.name}`}
                  onClick={() => update(area.id, { icon: nextIcon(area) })}
                >
                  <Icon name={iconOf(area)} />
                </button>
                <button
                  type="button"
                  className="area-swatch"
                  aria-label={`Trocar a cor de ${area.name} (agora ${COLOR_NAME[colorOf(area, index)]})`}
                  onClick={() => update(area.id, { color: nextColor(area, index) })}
                />
              </div>
              <div className="area-row-main">
                {isBuiltin(area.id) ? (
                  <strong>{area.name}</strong>
                ) : (
                  <AreaName name={area.name} onChange={name => update(area.id, { name })} />
                )}
                {!isBuiltin(area.id) && (
                  <Chips
                    label={`Como contar ${area.name}`}
                    options={MEASURES}
                    value={area.measure}
                    onChange={m =>
                      update(area.id, {
                        measure: m,
                        goal: Math.min(goalStep(m).max, DEFAULT_GOAL[m])
                      })
                    }
                  />
                )}
                <GoalStepper area={area} onChange={goal => update(area.id, { goal })} />
              </div>
              <button
                type="button"
                className="icon-button delete-button"
                aria-label={`Remover a área ${area.name}`}
                onClick={() => onChange(areas.filter(a => a.id !== area.id))}
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Nome editável: só repassa nomes não vazios, para nunca salvar uma área sem nome. */
function AreaName({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const [draft, setDraft] = useState(name);
  return (
    <input
      aria-label={`Nome da área ${name}`}
      maxLength={40}
      value={draft}
      onChange={e => {
        setDraft(e.target.value);
        if (e.target.value.trim()) onChange(e.target.value.trim());
      }}
      onBlur={() => setDraft(name)}
    />
  );
}
