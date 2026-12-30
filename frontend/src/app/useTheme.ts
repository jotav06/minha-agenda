import { useEffect } from 'react';
import { useSetting } from '../db/repository';
import type { ThemeChoice } from '../db/types';

/** O visual foi pensado primeiro para o escuro; quem preferir troca em Mais → Aparência. */
export const DEFAULT_THEME: ThemeChoice = 'dark';

/** Aplica o tema salvo (escuro, claro ou do sistema) no elemento <html>. */
export function useThemeSync() {
  const theme = useSetting('theme') ?? DEFAULT_THEME;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
