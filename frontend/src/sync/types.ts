export type Collection = 'records' | 'settings';
export const COLLECTIONS: readonly Collection[] = ['records', 'settings'];

/** O que este aparelho sabe da cópia do servidor. */
export interface SyncMeta {
  /** `${coleção}:${id}` */
  key: string;
  collection: Collection;
  id: string;
  revision: number;
  /** Hash do conteúdo na última sincronização; `null` se o item está excluído no servidor. */
  hash: string | null;
}

export interface SyncConflict {
  key: string;
  collection: Collection;
  id: string;
  /** Versão do servidor (`null` se ele excluiu o item). */
  remote: Record<string, unknown> | null;
  remoteRevision: number;
  detectedAt: string;
}

export interface Account {
  apiUrl: string;
  token: string;
  expiresAt: string;
  userId: string;
  email: string;
}

/** Chaves do store `syncState` e o tipo de cada valor. */
export interface SyncStateMap {
  apiUrl: string;
  account: Account;
  /** Usuário a que se referem `syncMeta` e os cursores. */
  syncedUserId: string;
  'cursor:records': number;
  'cursor:settings': number;
  lastSync: string;
}

export interface SyncStateRow<K extends keyof SyncStateMap = keyof SyncStateMap> {
  key: K;
  value: SyncStateMap[K];
}
