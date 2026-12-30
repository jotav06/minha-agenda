/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

// Arquivos da build com hash de conteúdo: só o que mudou é baixado de novo.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('index.html')));

// A versão nova espera o usuário tocar em "Atualizar" (mesma mensagem da versão 4.x).
self.addEventListener('message', event => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// Remove os caches da versão 4.x (minha-agenda-<versão>). Só os deste app:
// no GitHub Pages a origem é compartilhada entre repositórios.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(k => k.startsWith('minha-agenda-')).map(k => caches.delete(k)))
      )
  );
});
clientsClaim();

// Toque num lembrete: volta para uma janela aberta do app ou abre uma nova na tela certa.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const hash = (event.notification.data as { hash?: string } | null)?.hash ?? '#/inicio';
  const url = new URL(self.registration.scope);
  url.hash = hash;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
      const open = windows.find(w => w.url.startsWith(self.registration.scope));
      if (open) return open.focus().then(w => w.navigate(url.href));
      return self.clients.openWindow(url.href);
    })
  );
});
