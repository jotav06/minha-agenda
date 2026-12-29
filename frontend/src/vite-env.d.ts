/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  /** Endereço da API de sincronização (opcional). */
  readonly VITE_API_URL?: string;
}
