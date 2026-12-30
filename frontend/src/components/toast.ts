export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let nextId = 1;
const listeners = new Set<(toast: Toast | null) => void>();

export const currentToast = () => current;

/** Assina as mudanças; devolve a função que cancela. */
export function subscribeToast(listener: (toast: Toast | null) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const emit = (toast: Toast | null) => {
  current = toast;
  listeners.forEach(listener => listener(toast));
};

/** Mostra um aviso curto no rodapé, com uma ação opcional (ex.: "Desfazer"). */
export function showToast(message: string, action?: Toast['action']) {
  emit({ id: nextId++, message, action });
}

export const dismissToast = () => emit(null);
