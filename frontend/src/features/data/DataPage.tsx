import { useEffect, useState, type ChangeEvent } from 'react';
import { demoHref, IS_DEMO } from '../../app/demo';
import { Button, Card, PageHeader, Status } from '../../components/ui';
import { db } from '../../db/database';
import {
  BackupError,
  createBackup,
  downloadJson,
  importBackup,
  MAX_BACKUP_BYTES
} from '../../lib/backup';
import { today } from '../../lib/dates';
import { SyncCard } from '../../sync/SyncCard';

type Persistence = 'unsupported' | 'persisted' | 'best-effort';

export function DataPage() {
  const [message, setMessage] = useState('');
  const [persistence, setPersistence] = useState<Persistence>('unsupported');

  useEffect(() => {
    if (!('storage' in navigator) || !('persisted' in navigator.storage)) return;
    void navigator.storage.persisted().then(p => setPersistence(p ? 'persisted' : 'best-effort'));
  }, []);

  async function exportBackup() {
    downloadJson(await createBackup(db), `minha-agenda-backup-${today()}.json`);
    setMessage('Backup exportado. Guarde o arquivo em local seguro.');
  }

  async function onImport(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError('Arquivo maior que 5 MB');
      if (!confirm('Importar o backup? Itens com o mesmo ID serão substituídos; nada é apagado.'))
        return;
      const result = await importBackup(db, await file.text());
      setMessage(
        `Backup importado: ${result.records} registros e ${result.settings} configurações.`
      );
    } catch (err) {
      setMessage(
        `Falha na importação: ${err instanceof Error ? err.message : 'erro desconhecido'}`
      );
    } finally {
      input.value = '';
    }
  }

  async function requestPersistence() {
    const granted = await navigator.storage.persist();
    setPersistence(granted ? 'persisted' : 'best-effort');
  }

  return (
    <div className="page">
      <PageHeader
        title="Dados e backup"
        intro="Seus registros ficam neste aparelho e, se você quiser, numa conta sincronizada."
      />
      <div className="grid-2">
        <SyncCard />

        <Card title="Backup">
          <p>
            Sem uma conta sincronizada, exporte um backup regularmente: limpar os dados do navegador
            apaga o histórico. Backups das versões 2 a 5 são compatíveis.
          </p>
          <div className="actions">
            <Button onClick={() => void exportBackup()}>Exportar backup JSON</Button>
            <label className="btn btn-secondary">
              Importar backup JSON
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={e => void onImport(e)}
              />
            </label>
          </div>
          <Status>{message}</Status>
        </Card>

        <Card title="Armazenamento">
          {persistence === 'persisted' && (
            <p>
              ✓ Armazenamento persistente: o navegador não apagará seus dados para liberar espaço.
            </p>
          )}
          {persistence === 'best-effort' && (
            <>
              <p>
                O navegador pode apagar os dados se o aparelho ficar sem espaço. Peça armazenamento
                persistente (costuma ser aceito com o app instalado).
              </p>
              <Button variant="secondary" onClick={() => void requestPersistence()}>
                Pedir armazenamento persistente
              </Button>
            </>
          )}
          {persistence === 'unsupported' && (
            <p>Este navegador não informa o tipo de armazenamento.</p>
          )}
        </Card>

        <Card title="Demonstração">
          {IS_DEMO ? (
            <>
              <p>
                Você está no modo demonstração. Os dados são fictícios e ficam num banco separado;
                exportar e importar aqui também só afeta a demonstração.
              </p>
              <a className="btn btn-secondary" href={demoHref(false, '#/')}>
                Voltar aos meus dados
              </a>
            </>
          ) : (
            <>
              <p>
                Veja o app preenchido com seis semanas de dados fictícios. Seus registros não são
                lidos nem alterados.
              </p>
              <a className="btn btn-secondary" href={demoHref(true, '#/')}>
                Abrir demonstração
              </a>
            </>
          )}
        </Card>

        <Card title="Privacidade">
          <p>
            O código é público no GitHub. Seus registros só saem deste aparelho se você entrar numa
            conta de sincronização; nesse caso, uma cópia fica na API. O arquivo de backup contém
            dados pessoais: guarde-o com cuidado.
          </p>
        </Card>
      </div>
    </div>
  );
}
