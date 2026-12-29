import { useState } from 'react';

/** Substitui o módulo virtual do vite-plugin-pwa nos testes (jsdom não tem service worker). */
export function useRegisterSW() {
  return {
    needRefresh: useState(false),
    offlineReady: useState(false),
    updateServiceWorker: () => Promise.resolve()
  };
}
