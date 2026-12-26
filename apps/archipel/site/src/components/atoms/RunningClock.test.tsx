// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimeLeft, TimeSince } from './RunningClock';

const NOW = new Date('2026-12-26T12:00:00.000Z');

// @FollowsBlueprint test-component-render
describe('a running clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it.each([
    ['the time left', <TimeLeft key="left" deadline="2026-12-26T12:01:58.000Z" />, '1:58'],
    ['the time since', <TimeSince key="since" since="2026-12-26T11:59:22.000Z" />, '0:38'],
  ])('writes %s in the font whose digits share one width', (_name, clock, shown) => {
    const { container } = render(clock);
    expect(container.textContent).toBe(shown);
    expect(container.querySelector('span')?.className).toBe('font-clock');
  });

  it('turns red for the last seconds, and only then', () => {
    const { container, rerender } = render(<TimeLeft deadline="2026-12-26T12:00:10.000Z" />);
    expect(container.querySelector('span')?.className).toBe('font-clock');
    rerender(<TimeLeft deadline="2026-12-26T12:00:09.000Z" />);
    expect(container.textContent).toBe('0:09');
    expect(container.querySelector('span')?.className).toBe('font-clock text-no');
  });
});
