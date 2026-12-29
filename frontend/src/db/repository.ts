import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './database';
import type { AgendaRecord, RecordOf, RecordType, SettingKey, SettingsMap } from './types';

export function newId(): string {
  return crypto.randomUUID();
}

/** Todos os registros, atualizados automaticamente quando o banco muda. */
export function useAllRecords(): AgendaRecord[] | undefined {
  return useLiveQuery(() => db.records.toArray(), []);
}

export function useRecords<T extends RecordType>(type: T): RecordOf<T>[] | undefined {
  return useLiveQuery(
    // Sem índice por tipo (manter a versão 1 do banco); os volumes são pequenos.
    async () => (await db.records.toArray()).filter((r): r is RecordOf<T> => r.type === type),
    [type]
  );
}

export function saveRecord(record: AgendaRecord): Promise<string> {
  return db.records.put(record);
}

export function deleteRecord(id: string): Promise<void> {
  return db.records.delete(id);
}

export function useSetting<K extends SettingKey>(key: K): SettingsMap[K] | undefined {
  return useLiveQuery(async () => (await db.settings.get(key))?.value as SettingsMap[K], [key]);
}

export async function saveSetting<K extends SettingKey>(key: K, value: SettingsMap[K]) {
  await db.settings.put({ key, value });
}

export async function deleteSetting(key: SettingKey) {
  await db.settings.delete(key);
}
