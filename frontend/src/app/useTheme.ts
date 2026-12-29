import { useEffect } from 'react';
import { useSetting } from '../db/repository';

/** Aplica o tema salvo (claro, escuro ou do sistema) no elemento <html>. */
export function useThemeSync() {
  const theme = useSetting('theme') ?? 'system';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
