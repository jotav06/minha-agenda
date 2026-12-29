'use strict';
/* Integração PWA: versão exibida, registro do service worker e aviso de atualização.
   Não acessa IndexedDB, registros, configurações ou backups. */
(() => {
  const version = self.APP_VERSION || '';
  for (const el of document.querySelectorAll('[data-app-version]')) el.textContent = version;

  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;

  let banner;
  function showUpdate(worker) {
    if (banner) return;
    banner = document.createElement('div');
    banner.className = 'update-banner';
    banner.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = 'Nova versão disponível.';
    const later = document.createElement('button');
    later.type = 'button';
    later.className = 'secondary';
    later.textContent = 'Depois';
    later.addEventListener('click', () => banner.remove());
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.textContent = 'Atualizar';
    apply.addEventListener('click', () => {
      apply.disabled = true;
      apply.textContent = 'Atualizando…';
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
    banner.append(text, later, apply);
    document.body.append(banner);
  }

  // Recarrega uma única vez quando a versão nova assume o controle da página.
  let reloading = false;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });

  navigator.serviceWorker
    // updateViaCache 'none': version.js (importScripts) é sempre conferido no servidor.
    .register('./service-worker.js', { updateViaCache: 'none' })
    .then(reg => {
      const offer = worker => {
        if (worker && navigator.serviceWorker.controller) showUpdate(worker);
      };
      offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offer(worker);
        });
      });
      // Procura versões novas ao voltar para o app (útil quando ele fica aberto por dias).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(console.warn);
})();
