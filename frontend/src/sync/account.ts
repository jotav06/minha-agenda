import type { AgendaDatabase } from '../db/database';
import { authApi } from './api';
import { getState, setState } from './engine';
import type { Account } from './types';

/** Endereço da API definido na build (`VITE_API_URL`); pode ser trocado na tela Dados. */
export const DEFAULT_API_URL = (import.meta.env.VITE_API_URL ?? '').trim();

export async function getApiUrl(db: AgendaDatabase): Promise<string> {
  return (await getState(db, 'apiUrl')) ?? DEFAULT_API_URL;
}

/** Conta com sessão válida, ou `undefined`. */
export async function getAccount(db: AgendaDatabase): Promise<Account | undefined> {
  const account = await getState(db, 'account');
  if (!account || new Date(account.expiresAt) <= new Date()) return undefined;
  return account;
}

export async function signIn(
  db: AgendaDatabase,
  mode: 'login' | 'register',
  apiUrl: string,
  email: string,
  password: string
): Promise<Account> {
  const url = apiUrl.trim().replace(/\/+$/, '');
  const response = await authApi.signIn(url, mode, email.trim(), password);
  const account: Account = {
    apiUrl: url,
    token: response.access_token,
    expiresAt: response.expires_at,
    userId: response.user.id,
    email: response.user.email
  };
  await db.transaction('rw', [db.syncState, db.syncMeta, db.syncConflicts], async () => {
    // Outra conta: o que este aparelho sabia do servidor não vale mais.
    // Os registros locais ficam e serão enviados para a conta nova.
    if ((await getState(db, 'syncedUserId')) !== account.userId) {
      await db.syncMeta.clear();
      await db.syncConflicts.clear();
      await db.syncState.bulkDelete(['cursor:records', 'cursor:settings', 'lastSync']);
      await setState(db, 'syncedUserId', account.userId);
    }
    await setState(db, 'apiUrl', url);
    await setState(db, 'account', account);
  });
  return account;
}

/** Sai da conta. Os dados continuam no aparelho. */
export async function signOut(db: AgendaDatabase) {
  const account = await getState(db, 'account');
  await db.syncState.delete('account');
  if (account) await authApi.signOut(account.apiUrl, account.token).catch(() => undefined);
}

/** A API recusou o token (expirado ou revogado). */
export async function forgetSession(db: AgendaDatabase) {
  await db.syncState.delete('account');
}
