import { describe, expect, it } from 'vitest';
import { AgendaDatabase } from './database';

/** Cria o banco como as versões 2 a 4 faziam, com a API do IndexedDB e sem Dexie. */
function createLegacyDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      const legacy = request.result;
      legacy.createObjectStore('records', { keyPath: 'id' });
      legacy.createObjectStore('settings', { keyPath: 'key' });
    };
    request.onsuccess = () => {
      const legacy = request.result;
      const tx = legacy.transaction(['records', 'settings'], 'readwrite');
      tx.objectStore('records').put({
        id: 'w1',
        type: 'workout',
        date: '2026-10-01',
        exercise: 'Flexão',
        sets: 3,
        reps: '10'
      });
      tx.objectStore('settings').put({ key: 'theme', value: 'dark' });
      tx.oncomplete = () => {
        legacy.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error ?? new Error('falha'));
    };
    request.onerror = () => reject(request.error ?? new Error('falha'));
  });
}

describe('compatibilidade com o banco da versão 4.x', () => {
  it('atualiza o banco existente sem perder dados', async () => {
    await createLegacyDatabase('legacy-test');
    const db = new AgendaDatabase('legacy-test');
    expect(await db.records.get('w1')).toMatchObject({ exercise: 'Flexão' });
    expect((await db.settings.get('theme'))?.value).toBe('dark');
    // Versão 2: só ganhou os stores da sincronização.
    expect(db.verno).toBe(0.2);
    expect(db.backendDB().version).toBe(2);
    expect([...db.backendDB().objectStoreNames].sort()).toEqual([
      'records',
      'settings',
      'syncConflicts',
      'syncMeta',
      'syncState'
    ]);
    db.close();
  });
});
