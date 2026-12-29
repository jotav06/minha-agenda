import { Card, Field } from '../../components/ui';
import { saveSetting, useSetting } from '../../db/repository';
import type { ThemeChoice } from '../../db/types';

export function ThemeCard() {
  const theme = useSetting('theme') ?? 'system';
  return (
    <Card title="Aparência">
      <Field label="Tema" hint="Preferência salva neste aparelho.">
        <select
          value={theme}
          onChange={e => void saveSetting('theme', e.target.value as ThemeChoice)}
        >
          <option value="system">Seguir o sistema</option>
          <option value="light">Claro</option>
          <option value="dark">Escuro</option>
        </select>
      </Field>
    </Card>
  );
}
