// @vitest-environment jsdom
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectWhileRead } from './connect-while-read.adapter';
import { LIVE_CONNECTION_EVENT } from './connect-while-read.core';

const RUNNERS = ['runners', 'live'] as const;
const ACCOUNT = ['account'] as const;

function listenOn(updates: typeof RUNNERS | typeof ACCOUNT = RUNNERS) {
  const queryClient = new QueryClient();
  const close = vi.fn<() => void>();
  const open = vi.fn<Parameters<typeof connectWhileRead>[1]>(() => close);
  const stop = connectWhileRead({ queryClient, updates }, open);
  const mountRead = (queryKey: readonly string[], isEnabled = true) =>
    new QueryObserver(queryClient, {
      queryKey,
      queryFn: () => Promise.resolve('read'),
      enabled: isEnabled,
    }).subscribe(() => undefined);
  return { close, mountRead, open, queryClient, stop };
}

beforeEach(() => {
  vi.stubGlobal('innerWidth', 375);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-jsdom-gap-stub
describe('connectWhileRead', () => {
  it('opens nothing on a page that only knows the member is signed in', () => {
    const page = listenOn();
    page.queryClient.setQueryData(ACCOUNT, { isSignedIn: true });
    page.queryClient.setQueryData(RUNNERS, 'kept from an earlier visit');
    page.mountRead(ACCOUNT);
    page.mountRead(RUNNERS, false);
    window.dispatchEvent(new Event('resize'));
    expect(page.open).not.toHaveBeenCalled();
  });

  it('opens once for all the components that read, and closes when the last one leaves', () => {
    const page = listenOn();
    const leaveFirst = page.mountRead(RUNNERS);
    const leaveSecond = page.mountRead([...RUNNERS, 'podium']);
    expect(page.open).toHaveBeenCalledTimes(1);
    leaveFirst();
    expect(page.close).not.toHaveBeenCalled();
    leaveSecond();
    expect(page.close).toHaveBeenCalledTimes(1);
    page.mountRead(RUNNERS);
    expect(page.open).toHaveBeenCalledTimes(2);
  });

  it('opens at once when a component already reads', () => {
    const page = listenOn(ACCOUNT);
    page.mountRead(RUNNERS);
    connectWhileRead({ queryClient: page.queryClient, updates: RUNNERS }, page.open);
    expect(page.open).toHaveBeenCalledTimes(1);
  });

  it('waits for the first display of a page the phone loaded behind another, then stays', () => {
    vi.stubGlobal('innerWidth', 0);
    const page = listenOn();
    page.mountRead(RUNNERS);
    expect(page.open).not.toHaveBeenCalled();
    vi.stubGlobal('innerWidth', 375);
    window.dispatchEvent(new Event('resize'));
    expect(page.open).toHaveBeenCalledTimes(1);
    vi.stubGlobal('innerWidth', 0);
    window.dispatchEvent(new Event('resize'));
    expect(page.close).not.toHaveBeenCalled();
  });

  it('closes when stopped, and follows nothing afterwards', () => {
    const page = listenOn();
    page.mountRead(RUNNERS);
    page.stop();
    expect(page.close).toHaveBeenCalledTimes(1);
    page.mountRead(RUNNERS);
    window.dispatchEvent(new Event('resize'));
    expect(page.open).toHaveBeenCalledTimes(1);
    expect(page.close).toHaveBeenCalledTimes(1);
  });

  it('announces each opening with the read that holds it, for the walk of the screens', () => {
    const announced = vi.fn<(event: Event) => void>();
    window.addEventListener(LIVE_CONNECTION_EVENT, announced);
    const page = listenOn();
    expect(announced).not.toHaveBeenCalled();
    page.mountRead(RUNNERS)();
    page.mountRead(RUNNERS);
    window.removeEventListener(LIVE_CONNECTION_EVENT, announced);
    expect(announced.mock.calls.map(([event]) => event)).toMatchObject([
      { detail: RUNNERS },
      { detail: RUNNERS },
    ]);
  });

  it('hands over the browser connection to the address', () => {
    const WebSocketOfBrowser = vi.fn<(address: string) => void>();
    vi.stubGlobal('WebSocket', WebSocketOfBrowser);
    const page = listenOn();
    page.mountRead(RUNNERS);
    page.open.mock.lastCall?.[0]('wss://live.example/?ticket=signed');
    expect(WebSocketOfBrowser).toHaveBeenCalledExactlyOnceWith('wss://live.example/?ticket=signed');
  });
});
