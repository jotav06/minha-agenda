import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';

const QuickSheet = lazy(async () => ({
  default: (await import('../features/quick/QuickSheet')).QuickSheet
}));

/** Botão + (no meio da barra do celular, flutuante no computador) e o aviso de "salvo". */
export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
  const close = useCallback(() => setOpen(false), []);
  const saved = useCallback((message: string) => {
    setOpen(false);
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <>
      <button
        type="button"
        className="quick-add"
        aria-label="Anotar algo"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span className="quick-add-circle">
          <Icon name="plus" size={26} />
        </span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <QuickSheet onClose={close} onSaved={saved} />
        </Suspense>
      )}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <p className="toast">
            <Icon name="check" size={18} /> {toast}
          </p>
        )}
      </div>
    </>
  );
}
