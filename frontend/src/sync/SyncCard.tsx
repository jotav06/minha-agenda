import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type SubmitEvent } from 'react';
import { IS_DEMO } from '../app/demo';
import { Button, Card, Field, Status } from '../components/ui';
import { db } from '../db/database';
import { getAccount, getApiUrl, signIn, signOut } from './account';
import { ApiError } from './api';
import { runSync, useSyncStatus } from './controller';
import { describeItem } from './describe';
import { countPending, getState, resolveConflict } from './engine';
import type { SettingKey } from '../db/types';
import type { SyncConflict } from './types';

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function SyncCard() {
  if (IS_DEMO) {
    return (
      <Card title="Sincronização">
        <p>A sincronização fica desligada na demonstração.</p>
      </Card>
    );
  }
  return <SyncPanel />;
}

function SyncPanel() {
  const account = useLiveQuery(() => getAccount(db), [], null);
  if (account === null) return <Card title="Sincronização">{null}</Card>;
  return (
    <Card title="Sincronização">
      {account ? <Connected email={account.email} /> : <SignInForm />}
    </Card>
  );
}

function SignInForm() {
  const apiUrl = useLiveQuery(() => getApiUrl(db), []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const mode =
      e.nativeEvent.submitter?.getAttribute('value') === 'register' ? 'register' : 'login';
    const text = (name: string) => {
      const value = form.get(name);
      return typeof value === 'string' ? value : '';
    };
    setBusy(true);
    setMessage('Conectando… se a API estiver hibernando, pode levar até um minuto.');
    try {
      await signIn(db, mode, text('apiUrl'), text('email'), text('password'));
      setMessage('');
      void runSync();
    } catch (err) {
      setMessage(
        err instanceof ApiError && err.status === 401
          ? 'E-mail ou senha incorretos.'
          : err instanceof Error
            ? err.message
            : 'Falha ao entrar'
      );
    } finally {
      setBusy(false);
    }
  }

  if (apiUrl === undefined) return null;
  return (
    <form className="form" onSubmit={e => void submit(e)}>
      <p>
        Opcional: entre numa conta para manter uma cópia dos dados e usá-los em outros aparelhos. O
        app continua funcionando offline.
      </p>
      <Field label="Endereço da API">
        <input
          name="apiUrl"
          type="url"
          required
          placeholder="https://sua-api.onrender.com"
          defaultValue={apiUrl}
        />
      </Field>
      <Field label="E-mail">
        <input name="email" type="email" required autoComplete="email" maxLength={254} />
      </Field>
      <Field label="Senha" hint="Mínimo de 12 caracteres.">
        <input
          name="password"
          type="password"
          required
          minLength={12}
          maxLength={128}
          autoComplete="current-password"
        />
      </Field>
      <div className="actions">
        <Button type="submit" value="login" disabled={busy}>
          Entrar
        </Button>
        <Button type="submit" value="register" variant="secondary" disabled={busy}>
          Criar conta
        </Button>
      </div>
      <Status>{message}</Status>
    </form>
  );
}

function Connected({ email }: { email: string }) {
  const status = useSyncStatus();
  const lastSync = useLiveQuery(() => getState(db, 'lastSync'), []);
  const pending = useLiveQuery(() => countPending(db), [], 0);
  const conflicts = useLiveQuery(() => db.syncConflicts.toArray(), [], []);
  const syncing = status.phase === 'syncing';

  return (
    <>
      <p>
        Conectado como <strong>{email}</strong>.
      </p>
      <ul className="sync-facts">
        <li>Última sincronização: {lastSync ? formatTime(lastSync) : 'ainda não'}</li>
        <li>
          {pending === 0
            ? 'Nenhuma alteração pendente'
            : `${String(pending)} alteração(ões) para enviar`}
        </li>
      </ul>
      <div className="actions">
        <Button disabled={syncing} onClick={() => void runSync()}>
          {syncing ? 'Sincronizando…' : 'Sincronizar agora'}
        </Button>
        <Button variant="secondary" disabled={syncing} onClick={() => void signOut(db)}>
          Sair
        </Button>
      </div>
      <Status>{status.message}</Status>
      {conflicts.length > 0 && <ConflictList conflicts={conflicts} />}
    </>
  );
}

function ConflictList({ conflicts }: { conflicts: SyncConflict[] }) {
  async function resolve(key: string, keep: 'local' | 'remote') {
    await resolveConflict(db, key, keep);
    void runSync();
  }
  return (
    <div className="conflicts">
      <h4>Conflitos</h4>
      <p className="muted">
        Estes itens mudaram aqui e em outro aparelho. Escolha qual versão fica.
      </p>
      <ul className="list">
        {conflicts.map(c => (
          <ConflictRow key={c.key} conflict={c} onResolve={keep => void resolve(c.key, keep)} />
        ))}
      </ul>
    </div>
  );
}

function ConflictRow({
  conflict,
  onResolve
}: {
  conflict: SyncConflict;
  onResolve: (keep: 'local' | 'remote') => void;
}) {
  const { collection, id, remote } = conflict;
  const local = useLiveQuery(
    async (): Promise<unknown> =>
      collection === 'records' ? await db.records.get(id) : await db.settings.get(id as SettingKey),
    [collection, id],
    null
  );
  if (local === null) return null;
  const describe = (item: unknown) => (item ? describeItem(collection, id, item) : 'excluído');
  return (
    <li className="conflict-row">
      <div className="list-main">
        <span>
          <strong>Neste aparelho:</strong> {describe(local)}
        </span>
        <span>
          <strong>No servidor:</strong> {describe(remote)}
        </span>
      </div>
      <div className="actions">
        <Button variant="secondary" className="btn-small" onClick={() => onResolve('local')}>
          Manter deste aparelho
        </Button>
        <Button variant="secondary" className="btn-small" onClick={() => onResolve('remote')}>
          Manter do servidor
        </Button>
      </div>
    </li>
  );
}
