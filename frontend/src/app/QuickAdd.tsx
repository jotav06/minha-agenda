import { lazy, Suspense, useCallback, useState } from 'react';
import { Icon } from '../components/Icon';
import { showToast } from '../components/toast';

const QuickSheet = lazy(async () => ({
  default: (await import('../features/quick/QuickSheet')).QuickSheet
}));

/** Botão + (no meio da barra do celular, flutuante no computador). */
export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const saved = useCallback((message: string) => {
    setOpen(false);
    showToast(message);
  }, []);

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
    </>
  );
}
