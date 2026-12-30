import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { currentToast, dismissToast, subscribeToast, type Toast } from './toast';

/** Região de avisos: uma por app, anunciada a leitores de tela. */
export function Toaster() {
  const [toast, setToast] = useState<Toast | null>(currentToast);

  useEffect(() => subscribeToast(setToast), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismissToast, toast.action ? 5000 : 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toast && (
        <p className="toast" key={toast.id}>
          <Icon name="check" size={18} /> {toast.message}
          {toast.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.action?.run();
                dismissToast();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
