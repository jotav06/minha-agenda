import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { IS_DEMO } from './app/demo';
import { db } from './db/database';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/features.css';
import './styles/flows.css';
import './styles/screens.css';
import './styles/personal.css';
import './styles/motion.css';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

/** Tira a abertura (os dois "p" subindo) quando o app aparece, sem cortar a animação. */
function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = reduced ? 0 : Math.max(0, 1100 - performance.now());
  setTimeout(() => {
    splash.classList.add('is-out');
    setTimeout(() => splash.remove(), 350);
  }, wait);
}

const render = () => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  requestAnimationFrame(hideSplash);
};

// No modo demonstração, grava os dados fictícios antes de mostrar o app.
if (IS_DEMO) {
  void import('./features/demo/seed')
    .then(({ ensureDemoData }) => ensureDemoData(db))
    .finally(render);
} else {
  render();
}
