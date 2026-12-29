import { useState } from 'react';
import { db } from '../db/database';
import { demoHref } from './demo';

/** Faixa fixa do modo demonstração, com opções de recomeçar e sair. */
export function DemoBanner() {
  const [busy, setBusy] = useState(false);

  async function restart() {
    setBusy(true);
    const { seedDemo } = await import('../features/demo/seed');
    await seedDemo(db);
    setBusy(false);
  }

  return (
    <div className="demo-banner" role="note">
      <span>
        <strong>Modo demonstração:</strong> dados fictícios, separados dos seus.
      </span>
      <button type="button" disabled={busy} onClick={() => void restart()}>
        Recomeçar exemplo
      </button>
      <a href={demoHref(false, '#/')}>Sair da demonstração</a>
    </div>
  );
}
