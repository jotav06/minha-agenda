import { describe, expect, it } from 'vitest';
import { db } from '../db/database';
import { saveRecord } from '../db/repository';
import { BackupError, createBackup, importBackup, parseBackup } from './backup';

const legacyBackup = {
  app: 'minha-agenda',
  version: 2,
  exportedAt: '2026-10-01T10:00:00.000Z',
  records: [
    { id: 'w1', type: 'workout', date: '2026-10-01', exercise: 'Barra fixa', sets: 3, reps: '6' },
    { id: 'e1', type: 'event', date: '2026-10-05', title: 'Prova', category: 'Faculdade' }
  ],
  settings: [{ key: 'goals', value: { workouts: 4, english: 5, college: 120, cnh: 60 } }]
};

describe('backup JSON', () => {
  it('importa backups da versão 2 e preserva campos desconhecidos', async () => {
    const extra = { ...legacyBackup, records: [{ ...legacyBackup.records[0], custom: 'x' }] };
    expect(await importBackup(db, JSON.stringify(extra))).toEqual({ records: 1, settings: 1 });
    expect(await db.records.get('w1')).toMatchObject({ exercise: 'Barra fixa', custom: 'x' });
    expect((await db.settings.get('goals'))?.value).toMatchObject({ workouts: 4 });
  });

  it('substitui itens com o mesmo ID e não apaga os demais', async () => {
    await saveRecord({
      id: 'mine',
      type: 'event',
      date: '2026-01-01',
      title: 'Meu',
      category: 'Pessoal'
    });
    await saveRecord({
      id: 'e1',
      type: 'event',
      date: '2026-01-01',
      title: 'Velho',
      category: 'Outro'
    });
    await importBackup(db, JSON.stringify(legacyBackup));
    expect(await db.records.count()).toBe(3);
    expect(await db.records.get('e1')).toMatchObject({ title: 'Prova' });
  });

  it('exporta no formato 3, que importa de volta', async () => {
    await importBackup(db, JSON.stringify(legacyBackup));
    const backup = await createBackup(db);
    expect(backup).toMatchObject({ app: 'minha-agenda', version: 3 });
    await db.records.clear();
    await importBackup(db, JSON.stringify(backup));
    expect(await db.records.count()).toBe(2);
  });

  it.each([
    ['JSON inválido', '{'],
    ['outro app', JSON.stringify({ ...legacyBackup, app: 'outro' })],
    ['versão futura', JSON.stringify({ ...legacyBackup, version: 9 })],
    [
      'tipo de registro desconhecido',
      JSON.stringify({ ...legacyBackup, records: [{ id: 'x', type: 'hack' }] })
    ],
    ['registro sem id', JSON.stringify({ ...legacyBackup, records: [{ type: 'event' }] })]
  ])('recusa %s sem alterar o banco', async (_name, text) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
    await expect(importBackup(db, text)).rejects.toThrow(BackupError);
    expect(await db.records.count()).toBe(0);
  });
});
