import { useEffect, useRef } from 'react';
import { IS_DEMO } from '../../app/demo';
import { useAllRecords, useSetting } from '../../db/repository';
import type { TaskRecord } from '../../db/types';
import { today, weekStart } from '../../lib/dates';
import { streak } from '../../lib/streak';
import { useSnoozes } from '../home/snooze';
import { taskKey, useRoutine } from '../schedule/routine';
import { DEFAULT_REMINDERS, dueReminders, type Reminder } from './reminders';

const SENT_KEY = 'minha-agenda:lembretes-enviados';
const TICK_MS = 30_000;

export const notificationsSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

/** Avisos já mostrados hoje (neste aparelho), para não repetir. */
function sentToday(date: string): Set<string> {
  try {
    const saved = JSON.parse(localStorage.getItem(SENT_KEY) ?? 'null') as {
      date?: string;
      keys?: string[];
    } | null;
    return new Set(saved?.date === date ? saved.keys : []);
  } catch {
    return new Set();
  }
}

function markSent(date: string, keys: Set<string>) {
  localStorage.setItem(SENT_KEY, JSON.stringify({ date, keys: [...keys] }));
}

export async function notify({ key, title, body }: Reminder, hash = '#/inicio') {
  const options: NotificationOptions = {
    body,
    tag: key,
    icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
    data: { hash }
  };
  const registration =
    'serviceWorker' in navigator
      ? await navigator.serviceWorker.getRegistration().catch(() => undefined)
      : undefined;
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

/**
 * Confere a cada 30 segundos se há algo para lembrar. Funciona com o app aberto ou
 * instalado e rodando em segundo plano; com ele fechado, o navegador não acorda o app.
 */
export function useReminders() {
  const settings = { ...DEFAULT_REMINDERS, ...useSetting('reminders') };
  const records = useAllRecords();
  const { routine } = useRoutine();
  const { snoozedUntil } = useSnoozes();
  const latest = useRef({ settings, records, routine, snoozedUntil });
  useEffect(() => {
    latest.current = { settings, records, routine, snoozedUntil };
  });
  const active = settings.enabled && !IS_DEMO && notificationsSupported();

  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const { settings, records, routine, snoozedUntil } = latest.current;
      if (!records || Notification.permission !== 'granted') return;
      const now = new Date();
      const date = today();
      const day = now.getDay();
      const week = weekStart(now);
      const marked = new Set(
        records.filter((r): r is TaskRecord => r.type === 'task').map(r => r.id)
      );
      const due = dueReminders({
        date,
        minutes: now.getHours() * 60 + now.getMinutes(),
        items: routine[day] ?? [],
        isDone: item => marked.has(taskKey(week, day, item.id)),
        snoozedUntil,
        settings,
        streak: streak(records, date)
      });
      const sent = sentToday(date);
      const fresh = due.filter(r => !sent.has(r.key));
      if (fresh.length === 0) return;
      fresh.forEach(r => sent.add(r.key));
      markSent(date, sent);
      for (const reminder of fresh)
        void notify(reminder, reminder.key.endsWith('sequencia') ? '#/progresso' : '#/inicio');
    };
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, [active]);
}
