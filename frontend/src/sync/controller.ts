import Dexie from 'dexie';
import { useEffect, useSyncExternalStore } from 'react';
import { IS_DEMO } from '../app/demo';
import { db } from '../db/database';
import { forgetSession, getAccount } from './account';
import { ApiError, createSyncApi } from './api';
import { syncOnce, type SyncReport } from './engine';

export type SyncPhase = 'idle' | 'syncing' | 'done' | 'error' | 'offline';

export interface SyncStatus {
  phase: SyncPhase;
  message: string;
  report?: SyncReport;
}

let status: SyncStatus = { phase: 'idle', message: '' };
const listeners = new Set<() => void>();

function setStatus(next: SyncStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status
  );
}

let running: Promise<void> | undefined;

/** Sincroniza agora, se houver conta. Chamadas simultâneas compartilham a mesma execução. */
export function runSync(): Promise<void> {
  running ??= doSync().finally(() => {
    running = undefined;
  });
  return running;
}

async function doSync() {
  if (IS_DEMO) return;
  const account = await getAccount(db);
  if (!account) return;
  if (!navigator.onLine) {
    setStatus({ phase: 'offline', message: 'Sem internet: as alterações serão enviadas depois.' });
    return;
  }
  setStatus({ phase: 'syncing', message: 'Sincronizando…' });
  try {
    const api = createSyncApi(account.apiUrl, account.token);
    const work = () => syncOnce(db, api);
    // Entre abas abertas ao mesmo tempo, uma sincroniza de cada vez.
    const report =
      'locks' in navigator
        ? await navigator.locks.request('minha-agenda-sync', work)
        : await work();
    setStatus({
      phase: 'done',
      message: report.conflicts
        ? `${String(report.conflicts)} conflito(s) para revisar.`
        : 'Tudo sincronizado.',
      report
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await forgetSession(db);
      setStatus({ phase: 'error', message: 'Sessão expirada. Entre novamente.' });
    } else {
      setStatus({
        phase: 'error',
        message: err instanceof Error ? err.message : 'Falha na sincronização'
      });
    }
  }
}

const CHANGE_DELAY_MS = 4_000;
const INTERVAL_MS = 10 * 60_000;

/**
 * Sincroniza ao abrir, ao voltar a internet, ao voltar para o app, alguns segundos depois
 * de cada alteração e a cada 10 minutos. Desligado no modo demonstração.
 */
export function useAutoSync() {
  useEffect(() => {
    if (IS_DEMO) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void runSync(), CHANGE_DELAY_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void runSync();
    };
    // Alterações em records/settings deste banco (de qualquer aba). As gravações da própria
    // sincronização são ignoradas, senão cada sincronização agendaria outra.
    const tables = new RegExp(`^idb://${db.name}/(records|settings)/`);
    const onMutation = (parts: Record<string, unknown>) => {
      if (status.phase !== 'syncing' && Object.keys(parts).some(k => tables.test(k))) soon();
    };

    void runSync();
    window.addEventListener('online', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    Dexie.on('storagemutated', onMutation);
    const interval = setInterval(() => void runSync(), INTERVAL_MS);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener('online', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
      Dexie.on('storagemutated').unsubscribe(onMutation);
    };
  }, []);
}
