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

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

const render = () => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
};

// No modo demonstração, grava os dados fictícios antes de mostrar o app.
if (IS_DEMO) {
  void import('./features/demo/seed')
    .then(({ ensureDemoData }) => ensureDemoData(db))
    .finally(render);
} else {
  render();
}
