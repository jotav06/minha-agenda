import Dexie, { type EntityTable } from 'dexie';
import { DEMO_DB_NAME, IS_DEMO } from '../app/demo';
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

/** Banco do app; no modo demonstração, um banco à parte com dados fictícios. */
export const db = new AgendaDatabase(IS_DEMO ? DEMO_DB_NAME : DB_NAME);

export type { SettingKey };
