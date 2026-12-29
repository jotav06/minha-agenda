import { useLiveQuery } from 'dexie-react-hooks';
import { useSyncExternalStore } from 'react';
import { IS_DEMO } from '../app/demo';
import { hrefFor } from '../app/routes';
import { Icon, type IconName } from '../components/Icon';
import { db } from '../db/database';
import { getAccount } from './account';
import { useSyncStatus } from './controller';

function useOnline(): boolean {
  return useSyncExternalStore(
    listener => {
      window.addEventListener('online', listener);
      window.addEventListener('offline', listener);
      return () => {
        window.removeEventListener('online', listener);
        window.removeEventListener('offline', listener);
      };
    },
    () => navigator.onLine
  );
}

type Tone = 'ok' | 'busy' | 'muted' | 'warning' | 'danger';

/** Estado da sincronização no topo do app. Só aparece com uma conta conectada. */
export function SyncBadge() {
  const account = useLiveQuery(async () => (IS_DEMO ? undefined : getAccount(db)), []);
  const conflicts = useLiveQuery(() => db.syncConflicts.count(), [], 0);
  const status = useSyncStatus();
  const online = useOnline();
  if (!account) return null;

  let icon: IconName = 'cloudCheck';
  let label = 'Sincronizado';
  let tone: Tone = 'ok';
  if (!online) {
    [icon, label, tone] = ['cloudOff', 'Offline: as alterações serão enviadas depois', 'muted'];
  } else if (status.phase === 'syncing') {
    [icon, label, tone] = ['sync', 'Sincronizando…', 'busy'];
  } else if (status.phase === 'error') {
    [icon, label, tone] = ['cloudAlert', status.message, 'danger'];
  } else if (conflicts > 0) {
    [icon, label, tone] = [
      'cloudAlert',
      `${String(conflicts)} conflito(s) para revisar`,
      'warning'
    ];
  }

  return (
    <a
      className={`sync-badge sync-${tone}`}
      href={hrefFor('dados')}
      title={label}
      aria-label={`Sincronização: ${label}`}
    >
      <Icon name={icon} size={20} className={tone === 'busy' ? 'spin' : undefined} />
    </a>
  );
}
