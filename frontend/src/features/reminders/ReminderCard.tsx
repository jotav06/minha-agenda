import { useState } from 'react';
import { Button, Card, Chips, Status } from '../../components/ui';
import { saveSetting, useSetting } from '../../db/repository';
import type { ReminderSettings } from '../../db/types';
import { DEFAULT_REMINDERS } from './reminders';
import { notificationsSupported, notify } from './useReminders';

const BEFORE = [
  [0, 'Na hora'],
  [5, '5 min antes'],
  [10, '10 min antes'],
  [15, '15 min antes']
] as const;

export function ReminderCard() {
  const settings = { ...DEFAULT_REMINDERS, ...useSetting('reminders') };
  const [permission, setPermission] = useState(() =>
    notificationsSupported() ? Notification.permission : 'denied'
  );
  const save = (change: Partial<ReminderSettings>) =>
    void saveSetting('reminders', { ...settings, ...change });

  async function enable() {
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') {
      save({ enabled: true });
      await notify({
        key: 'teste',
        title: 'Lembretes ligados',
        body: 'Vamos avisar antes de cada atividade da sua rotina.'
      });
    }
  }

  if (!notificationsSupported())
    return (
      <Card title="Lembretes">
        <p className="muted">
          Este navegador não mostra notificações. No iPhone, instale o app na tela de início
          (Compartilhar → Adicionar à Tela de Início) para ativar.
        </p>
      </Card>
    );

  const on = settings.enabled && permission === 'granted';
  return (
    <Card title="Lembretes">
      <p className="muted">
        Avisos antes das atividades da rotina e quando a sequência estiver para acabar. Chegam com o
        app aberto ou em segundo plano; para avisos garantidos da rotina, use “No seu calendário”
        logo abaixo.
      </p>
      {on ? (
        <>
          <Chips
            label="Antecedência"
            options={BEFORE}
            value={settings.before}
            onChange={before => save({ before })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={settings.streak}
              onChange={e => save({ streak: e.target.checked })}
            />
            <span>Avisar às 20h se a sequência estiver em risco</span>
          </label>
          <Button variant="secondary" onClick={() => save({ enabled: false })}>
            Desligar lembretes
          </Button>
        </>
      ) : (
        <Button onClick={() => void enable()} disabled={permission === 'denied'}>
          Ativar lembretes
        </Button>
      )}
      {permission === 'denied' && (
        <Status>
          As notificações estão bloqueadas para este site. Libere nas configurações do navegador.
        </Status>
      )}
      <p className="muted">
        Funcionam com o app aberto ou instalado e rodando em segundo plano. Com ele totalmente
        fechado, o sistema pode não avisar.
      </p>
    </Card>
  );
}
