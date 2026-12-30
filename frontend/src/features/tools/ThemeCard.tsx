import { Card, Chips } from '../../components/ui';
import { saveSetting, useSetting } from '../../db/repository';
import type { ThemeChoice } from '../../db/types';
import { DEFAULT_THEME } from '../../app/useTheme';

const THEMES = [
  ['dark', 'Escuro'],
  ['light', 'Claro'],
  ['system', 'Seguir o sistema']
] as const;

export function ThemeCard() {
  const theme = useSetting('theme') ?? DEFAULT_THEME;
  return (
    <Card title="Aparência">
      <Chips<ThemeChoice>
        label="Tema"
        options={THEMES}
        value={theme}
        onChange={next => void saveSetting('theme', next)}
      />
      <p className="muted">Preferência salva neste aparelho.</p>
    </Card>
  );
}
