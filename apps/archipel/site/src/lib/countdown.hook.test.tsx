// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCountdown, useElapsed } from './countdown.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.parse('2026-12-21T10:00:00.000Z');

function ClockProbe({ deadline }: { readonly deadline: string | null }) {
  return <output>{useCountdown(deadline) ?? 'none'}</output>;
}

function ElapsedProbe({ since }: { readonly since: string | null }) {
  return <output>{useElapsed(since) ?? 'none'}</output>;
}

function SlowProbe({ spend }: { readonly spend: () => void }) {
  const clock = useCountdown('2026-12-21T10:01:30.000Z');
  spend();
  return <output>{clock}</output>;
}

function drawClock(deadline: string) {
  return <ClockProbe key={deadline} deadline={deadline} />;
}

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mountClock(deadline: string | null): void {
  act(() => {
    stage.root?.render(<ClockProbe deadline={deadline} />);
  });
}

function readClock(): string | null | undefined {
  return document.querySelector('output')?.textContent;
}

async function advance(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

// @FollowsBlueprint test-hook-probe
describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    vi.useRealTimers();
  });

  it('shows nothing without a deadline', () => {
    mountClock(null);
    expect(readClock()).toBe('none');
  });

  it('counts the seconds down as the clock moves', async () => {
    mountClock('2026-12-21T10:01:30.000Z');
    expect(readClock()).toBe('1:30');
    await advance(499);
    expect(readClock()).toBe('1:30');
    await advance(1);
    expect(readClock()).toBe('1:29');
    await advance(500);
    expect(readClock()).toBe('1:29');
    await advance(28_500);
    expect(readClock()).toBe('1:00');
  });

  it.each([0, 120, 380, 499])(
    'starts a new delay at its whole length, %s ms after a tick',
    async (sinceTick) => {
      vi.setSystemTime(NOW + 230);
      mountClock('2026-12-21T10:00:01.230Z');
      await advance(1_000 + sinceTick);
      mountClock(new Date(Date.now() + 30_000).toISOString());
      expect(readClock()).toBe('0:30');
    },
  );

  it('counts the time since a moment up as the clock moves, and nothing without one', async () => {
    act(() => stage.root?.render(<ElapsedProbe since="2026-12-21T09:56:20.000Z" />));
    expect(readClock()).toBe('3:40');
    await advance(1_000);
    expect(readClock()).toBe('3:41');
    act(() => stage.root?.render(<ElapsedProbe since={null} />));
    expect(readClock()).toBe('none');
  });

  it('holds still between two ticks, so a render slower than a tick does not start another', () => {
    const spendLongerThanATick = vi.fn(() => {
      vi.setSystemTime(Date.now() + 700);
    });
    act(() => stage.root?.render(<SlowProbe spend={spendLongerThanATick} />));
    expect(spendLongerThanATick.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('runs one timer for every clock on the screen, until the last one leaves', () => {
    const both = ['2026-12-21T10:01:30.000Z', '2026-12-21T10:02:30.000Z'];
    act(() => stage.root?.render(both.map(drawClock)));
    expect(vi.getTimerCount()).toBe(1);
    act(() => stage.root?.render(both.slice(1).map(drawClock)));
    expect(vi.getTimerCount()).toBe(1);
    act(() => stage.root?.render(null));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops ticking once the clock leaves the screen', () => {
    mountClock('2026-12-21T10:01:30.000Z');
    expect(vi.getTimerCount()).toBe(1);
    act(() => stage.root?.render(null));
    expect(vi.getTimerCount()).toBe(0);
  });
});
