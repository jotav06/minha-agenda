/**
 * Sincronização offline-first.
 *
 * O app continua gravando só no IndexedDB. Para saber o que mudou, cada item sincronizado
 * tem em `syncMeta` a revisão do servidor e o hash do conteúdo naquele momento: se o hash
 * atual é outro, o item mudou aqui; se o item sumiu, foi excluído aqui. Assim qualquer
 * caminho de gravação (formulários, importação de backup) entra na sincronização, sem
 * ganchos no banco.
 *
 * Ordem: primeiro baixa (`pull`) o que mudou no servidor desde o último cursor, depois
 * envia (`push`) o que mudou aqui. Quando os dois lados mudaram o mesmo item, nada é
 * sobrescrito: o item vira um conflito e o usuário escolhe qual versão fica.
 */
import type { Table } from 'dexie';
import type { AgendaDatabase } from '../db/database';
import { RECORD_TYPES, type AgendaRecord, type SettingRow } from '../db/types';
import type { Change, RemoteItem, SyncApi } from './api';
import { contentHash } from './hash';
import { COLLECTIONS, type Collection, type SyncMeta, type SyncStateMap } from './types';

export const PULL_LIMIT = 500;
export const PUSH_BATCH = 100;

/**
 * Configurações que vão para a conta. O tema é de cada aparelho, e o banco nacional da CNH
 * é grande demais (e pode ser importado de novo).
 */
export const SYNCED_SETTINGS: ReadonlySet<string> = new Set([
  'goals',
  'dashboard41',
  'routine',
  'areas',
  'cnhPlan'
]);

type Item = AgendaRecord | SettingRow;

const metaKey = (collection: Collection, id: string) => `${collection}:${id}`;
const idOf = (item: Item): string => ('id' in item ? item.id : item.key);
const isSynced = (collection: Collection, id: string) =>
  collection === 'records' || SYNCED_SETTINGS.has(id);

function tableFor(db: AgendaDatabase, collection: Collection): Table<Item, string> {
  return (collection === 'records' ? db.records : db.settings) as unknown as Table<Item, string>;
}

/** Recusa dados do servidor que não teriam como ter saído deste app. */
function isValidRemote(collection: Collection, item: RemoteItem): boolean {
  if (item.deleted) return true;
  if (collection === 'settings') return item.data.key === item.id;
  return (
    item.data.id === item.id &&
    (RECORD_TYPES as readonly unknown[]).includes((item.data as { type?: unknown }).type)
  );
}

export async function getState<K extends keyof SyncStateMap>(
  db: AgendaDatabase,
  key: K
): Promise<SyncStateMap[K] | undefined> {
  return (await db.syncState.get(key))?.value as SyncStateMap[K] | undefined;
}

export async function setState<K extends keyof SyncStateMap>(
  db: AgendaDatabase,
  key: K,
  value: SyncStateMap[K]
) {
  await db.syncState.put({ key, value });
}

/** Aplica um item do servidor: sobrescreve só o que não mudou aqui. */
async function applyRemote(db: AgendaDatabase, collection: Collection, item: RemoteItem) {
  const key = metaKey(collection, item.id);
  const meta = await db.syncMeta.get(key);
  if (meta && meta.revision >= item.revision) return false; // já conhecido (ex.: enviado daqui)

  const table = tableFor(db, collection);
  const local = await table.get(item.id);
  const localHash = local ? contentHash(local) : null;
  const remoteHash = item.deleted ? null : contentHash(item.data);
  const changedHere = meta ? localHash !== meta.hash : local !== undefined;

  if (changedHere && localHash !== remoteHash) {
    await db.syncConflicts.put({
      key,
      collection,
      id: item.id,
      remote: item.deleted ? null : item.data,
      remoteRevision: item.revision,
      detectedAt: new Date().toISOString()
    });
    return false;
  }

  if (item.deleted) await table.delete(item.id);
  else await table.put(item.data as unknown as Item);
  await db.syncMeta.put({
    key,
    collection,
    id: item.id,
    revision: item.revision,
    hash: remoteHash
  });
  await db.syncConflicts.delete(key);
  return true;
}

export async function pull(db: AgendaDatabase, api: SyncApi, collection: Collection) {
  const cursorKey = `cursor:${collection}` as const;
  let after = (await getState(db, cursorKey)) ?? 0;
  let applied = 0;
  for (;;) {
    const page = await api.pull(collection, after, PULL_LIMIT);
    await db.transaction(
      'rw',
      [tableFor(db, collection), db.syncMeta, db.syncConflicts, db.syncState],
      async () => {
        for (const item of page.items) {
          if (!isSynced(collection, item.id) || !isValidRemote(collection, item)) continue;
          if (await applyRemote(db, collection, item)) applied++;
        }
        await setState(db, cursorKey, page.next_after);
      }
    );
    after = page.next_after;
    if (!page.has_more) return applied;
  }
}

interface Pending {
  change: Change;
  /** Hash do que está sendo enviado (`null` para exclusão). */
  hash: string | null;
}

/** O que mudou aqui desde a última sincronização, menos os itens em conflito. */
export async function pendingChanges(
  db: AgendaDatabase,
  collection: Collection
): Promise<Pending[]> {
  const prefix = `${collection}:`;
  const [locals, metas, blockedKeys] = await Promise.all([
    tableFor(db, collection).toArray(),
    db.syncMeta.where('key').startsWith(prefix).toArray(),
    db.syncConflicts.where('key').startsWith(prefix).primaryKeys()
  ]);
  const blocked = new Set(blockedKeys);
  const metaById = new Map(metas.map(m => [m.id, m]));
  const localIds = new Set<string>();
  const pending: Pending[] = [];

  for (const local of locals) {
    const id = idOf(local);
    localIds.add(id);
    if (!isSynced(collection, id) || blocked.has(metaKey(collection, id))) continue;
    const meta = metaById.get(id);
    const hash = contentHash(local);
    if (meta?.hash !== hash) {
      pending.push({ change: { id, base_revision: meta?.revision ?? 0, data: local }, hash });
    }
  }
  for (const meta of metas) {
    if (meta.hash === null || localIds.has(meta.id) || blocked.has(meta.key)) continue;
    pending.push({
      change: { id: meta.id, base_revision: meta.revision, deleted: true },
      hash: null
    });
  }
  return pending;
}

export async function countPending(db: AgendaDatabase): Promise<number> {
  const counts = await Promise.all(COLLECTIONS.map(c => pendingChanges(db, c)));
  return counts.reduce((total, list) => total + list.length, 0);
}

export async function push(db: AgendaDatabase, api: SyncApi, collection: Collection) {
  const pending = await pendingChanges(db, collection);
  let saved = 0;
  for (let i = 0; i < pending.length; i += PUSH_BATCH) {
    const batch = pending.slice(i, i + PUSH_BATCH);
    const results = await api.push(
      collection,
      batch.map(p => p.change)
    );
    const byId = new Map(batch.map(p => [p.change.id, p]));
    await db.transaction('rw', [db.syncMeta, db.syncConflicts], async () => {
      for (const result of results) {
        const sent = byId.get(result.id);
        if (!sent) continue;
        const key = metaKey(collection, result.id);
        const meta = (revision: number, hash: string | null): SyncMeta => ({
          key,
          collection,
          id: result.id,
          revision,
          hash
        });

        if (result.status === 'saved') {
          // Hash do que foi enviado: se o item mudou durante a requisição, segue pendente.
          await db.syncMeta.put(meta(result.revision, sent.hash));
          saved++;
        } else if (result.current === null) {
          // O servidor não tem o item: recomeça do zero na próxima vez.
          await db.syncMeta.delete(key);
        } else {
          const remoteHash = result.current.deleted ? null : contentHash(result.current.data);
          if (remoteHash === sent.hash) {
            await db.syncMeta.put(meta(result.current.revision, remoteHash));
          } else {
            await db.syncConflicts.put({
              key,
              collection,
              id: result.id,
              remote: result.current.deleted ? null : result.current.data,
              remoteRevision: result.current.revision,
              detectedAt: new Date().toISOString()
            });
          }
        }
      }
    });
  }
  return saved;
}

export interface SyncReport {
  pulled: number;
  pushed: number;
  conflicts: number;
}

export async function syncOnce(db: AgendaDatabase, api: SyncApi): Promise<SyncReport> {
  let pulled = 0;
  let pushed = 0;
  for (const c of COLLECTIONS) pulled += await pull(db, api, c);
  for (const c of COLLECTIONS) pushed += await push(db, api, c);
  await setState(db, 'lastSync', new Date().toISOString());
  return { pulled, pushed, conflicts: await db.syncConflicts.count() };
}

/**
 * Resolve um conflito. Nos dois casos a base passa a ser a revisão do servidor:
 * - `remote`: aplica a versão do servidor aqui;
 * - `local`: mantém a daqui, que difere do servidor e por isso sai no próximo envio.
 */
export async function resolveConflict(db: AgendaDatabase, key: string, keep: 'local' | 'remote') {
  await db.transaction('rw', [db.records, db.settings, db.syncMeta, db.syncConflicts], async () => {
    const conflict = await db.syncConflicts.get(key);
    if (!conflict) return;
    const { collection, id, remote, remoteRevision } = conflict;
    if (keep === 'remote') {
      const table = tableFor(db, collection);
      if (remote === null) await table.delete(id);
      else await table.put(remote as unknown as Item);
    }
    await db.syncMeta.put({
      key,
      collection,
      id,
      revision: remoteRevision,
      hash: remote === null ? null : contentHash(remote)
    });
    await db.syncConflicts.delete(key);
  });
}
