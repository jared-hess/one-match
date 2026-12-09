import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from './supabase';

// Reconcile with the server after joining or rejoining, including changes missed offline.
export function useLiveMessaging<T>(load: () => Promise<T>, conversationId?: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState(false);
  const trigger = useRef<() => void>(() => {});
  const sync = useCallback(() => trigger.current(), []);
  useEffect(() => {
    let active = true;
    let running = false;
    let pending = false;
    let connected = false;
    let retry = false;
    async function reconcile() {
      if (!active || document.hidden) return;
      if (running) {
        pending = true;
        return;
      }
      running = true;
      do {
        pending = false;
        try {
          const value = await load();
          if (active) {
            setData(value);
            setError(false);
            retry = false;
          }
        } catch {
          if (active) {
            setError(true);
            retry = true;
          }
        }
      } while (active && pending && !document.hidden);
      running = false;
    }
    trigger.current = reconcile;
    const backend = getSupabase();
    const channel = backend.available
      ? backend.client.channel('messaging:' + crypto.randomUUID())
      : null;
    if (channel) {
      for (const table of ['conversations', 'relationships', 'messages']) {
        const filter =
          conversationId && table === 'messages'
            ? 'conversation_id=eq.' + conversationId
            : undefined;
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, reconcile);
      }
      channel
        .on('system', {}, (event) => {
          connected = event.status === 'ok';
          if (connected) void reconcile();
        })
        .subscribe((status) => {
          // The socket may join before PostgreSQL starts streaming records.
          if (status === 'SUBSCRIBED') void reconcile();
          else connected = false;
        });
    }
    void reconcile();
    document.addEventListener('visibilitychange', reconcile);
    window.addEventListener('online', reconcile);
    window.addEventListener('focus', reconcile);
    const timer = window.setInterval(() => {
      if (!connected || retry) void reconcile();
    }, 10000);
    return () => {
      active = false;
      trigger.current = () => {};
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', reconcile);
      window.removeEventListener('online', reconcile);
      window.removeEventListener('focus', reconcile);
      if (channel && backend.available) void backend.client.removeChannel(channel);
    };
  }, [load, conversationId]);
  return { data, loading: data === undefined && !error, error, sync };
}
