/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// O site é publicado em https://jotav06.github.io/minha-agenda/
const BASE = '/minha-agenda/';

export default defineConfig({
  base: BASE,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      // Service worker próprio (src/service-worker.ts) para controlar a atualização.
      strategies: 'injectManifest',
      srcDir: 'src',
      // Mesmo nome da versão 4.x: quem já instalou o app recebe esta versão como atualização.
      filename: 'service-worker.ts',
      registerType: 'prompt',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'] },
      manifest: {
        id: './',
        name: 'Ippo',
        short_name: 'Ippo',
        description:
          'Sua semana do seu jeito, um passo de cada vez: rotina, metas e sequência, offline.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0c0d10',
        theme_color: '#0c0d10',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      }
    })
  ],
  test: {
    environment: 'jsdom',
    alias: { 'virtual:pwa-register/react': '/src/test/pwa-register-mock.ts' },
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    exclude: ['e2e/**', 'node_modules/**']
  }
});
