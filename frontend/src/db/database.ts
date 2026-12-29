import Dexie, { type EntityTable } from 'dexie';
import { DEMO_DB_NAME, IS_DEMO } from '../app/demo';
import type { AgendaRecord, SettingKey, SettingRow } from './types';
import type { SyncConflict, SyncMeta, SyncStateRow } from '../sync/types';

export const DB_NAME = 'minha-agenda-v2';

export class AgendaDatabase extends Dexie {
  records!: EntityTable<AgendaRecord, 'id'>;
  settings!: EntityTable<SettingRow, 'key'>;
  /** O que o servidor tem de cada item: revisão e hash do conteúdo sincronizado. */
  syncMeta!: EntityTable<SyncMeta, 'key'>;
  /** Itens alterados aqui e no servidor ao mesmo tempo, esperando uma decisão. */
  syncConflicts!: EntityTable<SyncConflict, 'key'>;
  /** Conta, endereço da API e cursores. Fica fora do backup de propósito. */
  syncState!: EntityTable<SyncStateRow, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    // O Dexie multiplica a versão por 10: 0.1 é a versão nativa 1, a mesma criada pelas
    // versões 2 a 4 do app. A 0.2 (nativa 2) só acrescenta os stores da sincronização;
    // `records` e `settings` não mudam, e o Dexie atualiza bancos antigos sozinho.
    this.version(0.1).stores({ records: 'id', settings: 'key' });
    this.version(0.2).stores({ syncMeta: 'key', syncConflicts: 'key', syncState: 'key' });
  }
}

/** Banco do app; no modo demonstração, um banco à parte com dados fictícios. */
export const db = new AgendaDatabase(IS_DEMO ? DEMO_DB_NAME : DB_NAME);

export type { SettingKey };
