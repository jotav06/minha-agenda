import type { Collection } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export interface RemoteItem {
  id: string;
  data: Record<string, unknown>;
  revision: number;
  deleted: boolean;
  seq: number;
}

export interface PullPage {
  items: RemoteItem[];
  next_after: number;
  has_more: boolean;
}

export type Change =
  | { id: string; base_revision: number; data: object }
  | { id: string; base_revision: number; deleted: true };

export interface RemoteVersion {
  revision: number;
  data: Record<string, unknown>;
  deleted: boolean;
}

export type ChangeResult =
  | { id: string; status: 'saved'; revision: number; seq: number }
  | { id: string; status: 'conflict'; current: RemoteVersion | null };

/** O que o motor de sincronização precisa do servidor (os testes usam um servidor falso). */
export interface SyncApi {
  pull(collection: Collection, after: number, limit: number): Promise<PullPage>;
  push(collection: Collection, changes: Change[]): Promise<ChangeResult[]>;
}

export interface TokenResponse {
  access_token: string;
  expires_at: string;
  user: { id: string; email: string };
}

// No plano gratuito do Render a API hiberna; acordar leva perto de um minuto.
const TIMEOUT_MS = 90_000;

function messageFor(status: number, detail: unknown): string {
  if (typeof detail === 'string') return detail;
  if (status === 422)
    return 'Dados inválidos. Confira o e-mail e a senha (mínimo de 12 caracteres).';
  return `Erro ${String(status)} na API`;
}

export async function request<T>(
  baseUrl: string,
  path: string,
  { token, method = 'GET', body }: { token?: string; method?: string; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(baseUrl.replace(/\/+$/, '') + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (err) {
    const timeout = err instanceof DOMException && err.name === 'TimeoutError';
    throw new ApiError(
      0,
      timeout ? 'A API demorou demais para responder' : 'Sem conexão com a API'
    );
  }
  if (response.status === 204) return undefined as T;
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = (json as { detail?: unknown } | null)?.detail;
    throw new ApiError(response.status, messageFor(response.status, detail));
  }
  return json as T;
}

export function createSyncApi(baseUrl: string, token: string): SyncApi {
  return {
    pull: (collection, after, limit) =>
      request<PullPage>(
        baseUrl,
        `/api/sync/${collection}?after=${String(after)}&limit=${String(limit)}`,
        {
          token
        }
      ),
    push: async (collection, changes) =>
      (
        await request<{ results: ChangeResult[] }>(baseUrl, `/api/sync/${collection}`, {
          token,
          method: 'POST',
          body: { changes }
        })
      ).results
  };
}

export const authApi = {
  signIn: (baseUrl: string, mode: 'login' | 'register', email: string, password: string) =>
    request<TokenResponse>(baseUrl, `/api/auth/${mode}`, {
      method: 'POST',
      body: { email, password }
    }),
  signOut: (baseUrl: string, token: string) =>
    request<undefined>(baseUrl, '/api/auth/logout', { token, method: 'POST' })
};
