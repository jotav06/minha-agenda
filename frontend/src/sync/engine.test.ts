import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgendaDatabase } from '../db/database';
import type { EventRecord } from '../db/types';
import { signIn } from './account';
import { ApiError, request, type Change, type ChangeResult, type SyncApi } from './api';
import { contentHash, stableStringify } from './hash';
import { countPending, getState, PUSH_BATCH, resolveConflict, syncOnce } from './engine';
import type { Collection } from './types';

/** Servidor em memória com as mesmas regras da API (revisões, marcas de exclusão, seq). */
class FakeServer implements SyncApi {
  seq = 0;
  pageSize = 1000;
  pushCalls = 0;
  items = new Map<
    string,
    { data: Record<string, unknown>; revision: number; deleted: boolean; seq: number }
  >();

  pull(collection: Collection, after: number, limit: number) {
    const rows = [...this.items.entries()]
      .filter(([k, v]) => k.startsWith(collection + ':') && v.seq > after)
      .sort(([, a], [, b]) => a.seq - b.seq);
    const page = rows.slice(0, Math.min(limit, this.pageSize));
    return Promise.resolve({
      items: page.map(([k, v]) => ({ id: k.slice(collection.length + 1), ...v })),
      next_after: page.at(-1)?.[1].seq ?? after,
      has_more: rows.length > page.length
    });
  }

  push(collection: Collection, changes: Change[]) {
    this.pushCalls++;
    expect(changes.length).toBeLessThanOrEqual(PUSH_BATCH);
    const results: ChangeResult[] = changes.map(change => {
      const key = `${collection}:${change.id}`;
      const current = this.items.get(key);
      const data =
        'data' in change ? (structuredClone(change.data) as Record<string, unknown>) : null;
      if (!current) {
        if (change.base_revision !== 0 || data === null)
          return { id: change.id, status: 'conflict', current: null };
      } else if (current.revision !== change.base_revision) {
        const { revision, deleted } = current;
        return {
          id: change.id,
          status: 'conflict',
          current: { revision, deleted, data: current.data }
        };
      }
      const revision = (current?.revision ?? 0) + 1;
      const keyField = collection === 'records' ? 'id' : 'key';
      this.items.set(key, {
        data: data ?? { [keyField]: change.id },
        revision,
        deleted: data === null,
        seq: ++this.seq
      });
      return { id: change.id, status: 'saved', revision, seq: this.seq };
    });
    return Promise.resolve(results);
  }
}

let counter = 0;
const opened: AgendaDatabase[] = [];
const device = () => {
  const d = new AgendaDatabase(`aparelho-${String(++counter)}`);
  opened.push(d);
  return d;
};

afterEach(() => {
  for (const d of opened.splice(0)) d.close();
  vi.unstubAllGlobals();
});

const event = (id: string, title: string): EventRecord => ({
  id,
  type: 'event',
  date: '2026-12-30',
  title,
  category: 'Pessoal'
});

describe('hash do conteúdo', () => {
  it('não depende da ordem das chaves e ignora undefined', () => {
    expect(stableStringify({ b: 1, a: [1, { d: 2, c: undefined }] })).toBe(
      '{"a":[1,{"d":2}],"b":1}'
    );
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
  });
});

describe('sincronização', () => {
  it('envia registros e configurações sincronizáveis, mas não o tema', async () => {
    const server = new FakeServer();
    const a = device();
    await a.records.put(event('e1', 'Dentista'));
    await a.settings.put({
      key: 'goals',
      value: { workouts: 3, english: 5, college: 60, cnh: 60 }
    });
    await a.settings.put({ key: 'theme', value: 'dark' });
    expect(await countPending(a)).toBe(2);

    const report = await syncOnce(a, server);
    expect(report).toEqual({ pulled: 0, pushed: 2, conflicts: 0 });
    expect([...server.items.keys()].sort()).toEqual(['records:e1', 'settings:goals']);
    expect(await countPending(a)).toBe(0);
    expect(await getState(a, 'lastSync')).toBeDefined();

    // Sem mudanças, nada é enviado de novo.
    expect((await syncOnce(a, server)).pushed).toBe(0);
  });

  it('leva criações, edições e exclusões de um aparelho para outro', async () => {
    const server = new FakeServer();
    const [a, b] = [device(), device()];

    await a.records.put(event('e1', 'Dentista'));
    await syncOnce(a, server);
    expect((await syncOnce(b, server)).pulled).toBe(1);
    expect(await b.records.get('e1')).toMatchObject({ title: 'Dentista' });

    await b.records.put(event('e1', 'Dentista às 15h'));
    await syncOnce(b, server);
    await syncOnce(a, server);
    expect(await a.records.get('e1')).toMatchObject({ title: 'Dentista às 15h' });

    await a.records.delete('e1');
    expect(await countPending(a)).toBe(1);
    await syncOnce(a, server);
    expect(server.items.get('records:e1')?.deleted).toBe(true);
    await syncOnce(b, server);
    expect(await b.records.get('e1')).toBeUndefined();
    expect(await countPending(b)).toBe(0);
  });

  it('não sobrescreve quando os dois lados mudaram; o usuário escolhe', async () => {
    const server = new FakeServer();
    const [a, b] = [device(), device()];
    await a.records.put(event('e1', 'Original'));
    await syncOnce(a, server);
    await syncOnce(b, server);

    await a.records.put(event('e1', 'Versão A'));
    await b.records.put(event('e1', 'Versão B'));
    await syncOnce(a, server);
    const report = await syncOnce(b, server);

    expect(report.conflicts).toBe(1);
    expect(await b.records.get('e1')).toMatchObject({ title: 'Versão B' });
    expect(server.items.get('records:e1')?.data.title).toBe('Versão A');
    expect(await countPending(b)).toBe(0); // item em conflito não é enviado

    await resolveConflict(b, 'records:e1', 'local');
    await syncOnce(b, server);
    expect(server.items.get('records:e1')?.data.title).toBe('Versão B');
    await syncOnce(a, server);
    expect(await a.records.get('e1')).toMatchObject({ title: 'Versão B' });
  });

  it('pode manter a versão do servidor, inclusive uma exclusão', async () => {
    const server = new FakeServer();
    const [a, b] = [device(), device()];
    await a.records.put(event('e1', 'Original'));
    await syncOnce(a, server);
    await syncOnce(b, server);

    await a.records.delete('e1');
    await b.records.put(event('e1', 'Editado em B'));
    await syncOnce(a, server);
    expect((await syncOnce(b, server)).conflicts).toBe(1);

    await resolveConflict(b, 'records:e1', 'remote');
    expect(await b.records.get('e1')).toBeUndefined();
    expect(await b.syncConflicts.count()).toBe(0);
    await syncOnce(b, server);
    expect(server.items.get('records:e1')?.deleted).toBe(true);
  });

  it('mudanças iguais nos dois lados não viram conflito', async () => {
    const server = new FakeServer();
    const [a, b] = [device(), device()];
    await a.records.put(event('e1', 'Original'));
    await syncOnce(a, server);
    await syncOnce(b, server);
    await a.records.put(event('e1', 'Igual'));
    await b.records.put(event('e1', 'Igual'));
    await syncOnce(a, server);
    expect((await syncOnce(b, server)).conflicts).toBe(0);
    expect(await countPending(b)).toBe(0);
  });

  it('envia em lotes e baixa em páginas', async () => {
    const server = new FakeServer();
    server.pageSize = 40;
    const [a, b] = [device(), device()];
    await a.records.bulkPut(Array.from({ length: 250 }, (_, i) => event(`e${String(i)}`, 'x')));
    await syncOnce(a, server);
    expect(server.pushCalls).toBe(3);
    expect((await syncOnce(b, server)).pulled).toBe(250);
    expect(await b.records.count()).toBe(250);
    expect(await getState(b, 'cursor:records')).toBe(server.seq);
  });

  it('ignora dados do servidor que não poderiam ter saído do app', async () => {
    const server = new FakeServer();
    server.items.set('records:x', {
      data: { id: 'outro', type: 'event' },
      revision: 1,
      deleted: false,
      seq: ++server.seq
    });
    server.items.set('records:y', {
      data: { id: 'y', type: 'hack' },
      revision: 1,
      deleted: false,
      seq: ++server.seq
    });
    server.items.set('settings:theme', {
      data: { key: 'theme', value: 'dark' },
      revision: 1,
      deleted: false,
      seq: ++server.seq
    });
    const a = device();
    expect((await syncOnce(a, server)).pulled).toBe(0);
    expect(await a.records.count()).toBe(0);
    expect(await a.settings.count()).toBe(0);
  });
});

describe('conta', () => {
  const respond = (user: string) =>
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            access_token: 'tok',
            expires_at: '2099-01-01T00:00:00Z',
            user: { id: user, email: `${user}@example.com` }
          }),
          { status: 200 }
        )
      )
    );

  it('ao trocar de conta, esquece o estado do servidor anterior e mantém os registros', async () => {
    const a = device();
    vi.stubGlobal('fetch', respond('u1'));
    await signIn(a, 'login', 'https://api.example.com/', 'u1@example.com', 'x'.repeat(12));
    expect((await getState(a, 'account'))?.apiUrl).toBe('https://api.example.com');

    await a.records.put(event('e1', 'Meu'));
    await syncOnce(a, new FakeServer());
    expect(await a.syncMeta.count()).toBe(1);

    // Mesma conta: o estado continua.
    await signIn(a, 'login', 'https://api.example.com', 'u1@example.com', 'x'.repeat(12));
    expect(await a.syncMeta.count()).toBe(1);

    vi.stubGlobal('fetch', respond('u2'));
    await signIn(a, 'login', 'https://api.example.com', 'u2@example.com', 'x'.repeat(12));
    expect(await a.syncMeta.count()).toBe(0);
    expect(await getState(a, 'cursor:records')).toBeUndefined();
    expect(await a.records.count()).toBe(1);
    expect(await countPending(a)).toBe(1);
  });

  it('traduz erros da API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ detail: 'Sessão inválida' }), { status: 401 })
        )
      )
    );
    await expect(request('https://api', '/x')).rejects.toEqual(
      new ApiError(401, 'Sessão inválida')
    );

    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    );
    await expect(request('https://api', '/x')).rejects.toMatchObject({
      status: 0,
      message: 'Sem conexão com a API'
    });
  });
});

describe('descrição dos conflitos', () => {
  it('mostra o conteúdo, não só o nome', async () => {
    const { describeItem } = await import('./describe');
    expect(
      describeItem('settings', 'goals', {
        key: 'goals',
        value: { workouts: 2, english: 5, college: 90, cnh: 60 }
      })
    ).toBe('Metas semanais: 2 treinos, inglês 5 dias, faculdade 90 min, CNH 60 min');
    expect(describeItem('records', 'e1', event('e1', 'Dentista'))).toBe(
      'Compromisso: Dentista · 30 de dez.'
    );
  });
});
