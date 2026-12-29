/** Leitura tipada de campos de formulário (FormData devolve string | File | null). */
export function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const text = (name: string): string => {
    const value = data.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  return { text, number: (name: string): number => Number(text(name)) };
}

/** Converte valores vindos de backups (que podem ter números como texto). */
export function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
