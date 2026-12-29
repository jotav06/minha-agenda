import { z } from 'zod';
import type { AgendaDatabase } from '../db/database';
import { RECORD_TYPES, type AgendaRecord, type SettingRow } from '../db/types';

export const BACKUP_VERSION = 3;
export const MAX_BACKUP_BYTES = 5_000_000;

const recordSchema = z.looseObject({ id: z.string().min(1), type: z.enum(RECORD_TYPES) });
const settingSchema = z.looseObject({ key: z.string().min(1) });

/** Backups das versões 2 e 3 (o formato não mudou desde a 3). */
const backupSchema = z.object({
  app: z.literal('minha-agenda'),
  version: z.union([z.literal(2), z.literal(3)]),
  exportedAt: z.string().optional(),
  records: z.array(recordSchema).max(30_000),
  settings: z.array(settingSchema).max(100)
});

export interface Backup {
  app: 'minha-agenda';
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  records: AgendaRecord[];
  settings: SettingRow[];
}

export async function createBackup(db: AgendaDatabase): Promise<Backup> {
  return {
    app: 'minha-agenda',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    records: await db.records.toArray(),
    settings: await db.settings.toArray()
  };
}

export class BackupError extends Error {}

export function parseBackup(text: string): { records: AgendaRecord[]; settings: SettingRow[] } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('O arquivo não é um JSON válido');
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) throw new BackupError('Backup incompatível ou com registros inválidos');
  return {
    records: result.data.records as unknown as AgendaRecord[],
    settings: result.data.settings as unknown as SettingRow[]
  };
}

/** Importa em uma única transação. Itens com o mesmo ID são substituídos; nada é apagado. */
export async function importBackup(db: AgendaDatabase, text: string) {
  const data = parseBackup(text);
  await db.transaction('rw', db.records, db.settings, async () => {
    await db.records.bulkPut(data.records);
    await db.settings.bulkPut(data.settings);
  });
  return { records: data.records.length, settings: data.settings.length };
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
