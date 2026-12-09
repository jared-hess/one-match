import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLiveMessaging } from './useLiveMessaging';
import * as backend from './supabase';
import { notificationRoute } from './androidPush';

describe('messaging updates', () => {
  it('loads missed events after subscribing and catches up on reconnect without a refresh button', async () => {
    let status!: (value: string) => void;
    const events: Record<string, () => void> = {};
    const channel = {
      on: vi.fn((_event, filter, change) => {
        events[filter.table] = change;
        return channel;
      }),
      subscribe: vi.fn((cb) => {
        status = cb;
      })
    };
    const removeChannel = vi.fn();
    vi.spyOn(backend, 'getSupabase').mockReturnValue({
      available: true,
      client: { channel: () => channel, removeChannel }
    } as unknown as ReturnType<typeof backend.getSupabase>);
    let snapshot = 'empty';
    const load = vi.fn(async () => snapshot);
    const { result, unmount } = renderHook(() => useLiveMessaging(load));
    await waitFor(() => expect(result.current.data).toBe('empty'));
    snapshot = 'new match';
    await act(async () => status('SUBSCRIBED'));
    await waitFor(() => expect(result.current.data).toBe('new match'));
    snapshot = 'message during subscription setup';
    await act(async () => {
      channel.on.mock.calls.find((call) => call[0] === 'system')![2]({ status: 'ok' });
    });
    await waitFor(() => expect(result.current.data).toBe(snapshot));
    snapshot = 'new message';
    await act(async () => events.messages());
    await waitFor(() => expect(result.current.data).toBe('new message'));
    snapshot = 'message while offline';
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(result.current.data).toBe('message while offline'));
    unmount();
    expect(removeChannel).toHaveBeenCalledWith(channel);
    vi.restoreAllMocks();
  });

  it('routes notification taps to the signed-in recipient only', () => {
    const id = '9a89edc8-8590-480a-81d3-54fd6250d744';
    const data = { recipient: 'recipient', conversation: id };
    expect(notificationRoute(data, 'recipient', true)).toBe('/operator/messages/' + id);
    expect(notificationRoute(data, 'recipient', false)).toBe('/messages');
    expect(notificationRoute(data, 'another-account', true)).toBeNull();
    expect(
      notificationRoute({ ...data, conversation: '../settings' }, 'recipient', true)
    ).toBeNull();
  });
});
