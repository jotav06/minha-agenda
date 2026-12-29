import { DEMO_DB_NAME } from '../../app/demo';
import type { AgendaDatabase } from '../../db/database';
import { today } from '../../lib/dates';
import { buildDemoData } from './demoData';

const SEEDED_KEY = 'minha-agenda-demo-seeded';

/** Apaga o banco de demonstração e grava os dados fictícios, numa única transação. */
export async function seedDemo(db: AgendaDatabase, now = today()) {
  // Proteção: este código apaga o banco; nunca pode rodar no banco com os dados reais.
  if (db.name !== DEMO_DB_NAME) throw new Error('seedDemo só roda no banco de demonstração');
  const data = buildDemoData(now);
  await db.transaction('rw', db.records, db.settings, async () => {
    await db.records.clear();
    await db.settings.clear();
    await db.records.bulkPut(data.records);
    await db.settings.bulkPut(data.settings);
  });
  sessionStorage.setItem(SEEDED_KEY, now);
}

/**
 * Cada visita começa com dados novos (datas relativas a hoje). Dentro da mesma aba,
 * o que o visitante fizer continua lá ao recarregar.
 */
export async function ensureDemoData(db: AgendaDatabase, now = today()) {
  if (sessionStorage.getItem(SEEDED_KEY) !== now) await seedDemo(db, now);
}
