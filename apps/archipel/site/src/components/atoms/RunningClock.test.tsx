// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimeLeft } from './RunningClock';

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

  it('writes the time left in the font whose digits share one width', () => {
    const { container } = render(<TimeLeft deadline="2026-12-26T12:01:58.000Z" />);
    expect(container.textContent).toBe('1:58');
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
