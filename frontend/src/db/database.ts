import Dexie, { type EntityTable } from 'dexie';
import type { AgendaRecord, SettingKey, SettingRow } from './types';

export const DB_NAME = 'minha-agenda-v2';

export class AgendaDatabase extends Dexie {
  records!: EntityTable<AgendaRecord, 'id'>;
  settings!: EntityTable<SettingRow, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    // O Dexie multiplica a versão por 10: 0.1 abre a versão nativa 1, a mesma criada pelas
    // versões 2 a 4 do app. Sem índices novos, o banco existente abre sem migração.
    this.version(0.1).stores({ records: 'id', settings: 'key' });
  }
}

export const db = new AgendaDatabase();

export type { SettingKey };
