importScripts('./version.js');
const CACHE = 'minha-agenda-' + self.APP_VERSION;
const ASSETS = [
  './',
  './index.html',
  './version.js',
  './pwa.js',
  './style.css',
  './v3.css',
  './v4.css',
  './v41.css',
  './cnh.css',
  './app.js',
  './cnh-questions.js',
  './cnh-illustrated.js',
  './cnh-mosaic.js',
  './assets/cnh/pare.svg',
  './assets/cnh/preferencia.svg',
  './assets/cnh/velocidade.svg',
  './assets/cnh/proibido.svg',
  './assets/cnh/faixa.svg',
  './assets/cnh/ciclista.svg',
  './v3.js',
  './v4.js',
  './v41.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];
// Instala sem ativar: a versão nova espera até o usuário tocar em "Atualizar" (pwa.js),
// para a página aberta não misturar arquivos de versões diferentes.
// cache: 'reload' ignora o cache HTTP e garante os arquivos desta versão.
// Exceção: se nenhum cache versionado existir (primeira instalação ou vindo do service worker
// antigo, cujas páginas não exibem o aviso), ativa imediatamente como antes.
const VERSIONED = /^minha-agenda-\d+\.\d+\.\d+$/;
self.addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const previous = (await caches.keys()).filter(k => k !== CACHE && VERSIONED.test(k));
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })));
      if (!previous.length) await self.skipWaiting();
    })()
  )
);
self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      // Só apaga caches deste app: no GitHub Pages a origem é compartilhada entre repositórios.
      .then(keys =>
        Promise.all(
          keys.filter(k => k !== CACHE && k.startsWith('minha-agenda-')).map(k => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
);
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request).then(
      cached =>
        cached ||
        fetch(e.request).then(res => {
          if (
            res.ok &&
            new URL(e.request.url).pathname.startsWith(
              new URL('./', self.registration.scope).pathname
            )
          ) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
          }
          return res;
        })
    )
  );
});
