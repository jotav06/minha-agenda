import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../components/ui';

/** Aviso de nova versão: a atualização só é aplicada quando o usuário aceita. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Procura versões novas ao voltar para o app (útil quando ele fica aberto por dias).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
      });
    }
  });

  if (!needRefresh) return null;
  return (
    <div className="banner" role="status">
      <span>Nova versão disponível.</span>
      <Button variant="ghost" onClick={() => setNeedRefresh(false)}>
        Depois
      </Button>
      <Button onClick={() => void updateServiceWorker(true)}>Atualizar</Button>
    </div>
  );
}
