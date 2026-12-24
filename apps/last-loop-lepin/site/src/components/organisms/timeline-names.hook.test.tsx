// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimelineNames } from './timeline-names.hook';

const room = vi.hoisted(() => ({ characterWidth: 10, listeners: new Set<() => void>() }));

vi.mock('../../lib/text-room.adapter', () => ({
  measureTextWidth: (text: string) => text.length * room.characterWidth,
  watchTextRoom: (_line: HTMLElement, onChange: () => void) => {
    room.listeners.add(onChange);
    return () => room.listeners.delete(onChange);
  },
}));

const GAP_PX = 4;

interface DrawnPoint {
  readonly name: string;
  readonly time: string;
}

const drawnAnswers: boolean[] = [];

function Line({ points }: { readonly points: readonly DrawnPoint[] }) {
  const { areAllShown, attachLine } = useTimelineNames(GAP_PX);
  drawnAnswers.push(areAllShown);
  return (
    <ol ref={attachLine} data-testid="line" data-all={String(areAllShown)}>
      {points.map(({ name, time }) => (
        <li key={name}>
          <span data-point-name>{name}</span>
          <span data-point-time>{time}</span>
        </li>
      ))}
    </ol>
  );
}

function readAnswer(): string | null {
  return screen.getByTestId('line').getAttribute('data-all');
}

// @FollowsBlueprint test-component-render
describe('useTimelineNames', () => {
  const lineWidth = vi.fn(() => 74);

  beforeEach(() => {
    room.characterWidth = 10;
    drawnAnswers.length = 0;
    lineWidth.mockReturnValue(74);
    vi.spyOn(HTMLOListElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, lineWidth(), 0),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('draws the names only once they are measured, and shows them when they fill the line', () => {
    render(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '' },
        ]}
      />,
    );
    expect(drawnAnswers[0]).toBe(false);
    expect(readAnswer()).toBe('true');
  });

  it('hides the names on a line shorter than them by a part of a pixel', () => {
    lineWidth.mockReturnValue(73.6);
    render(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '' },
        ]}
      />,
    );
    expect(readAnswer()).toBe('false');
  });

  it('counts the time drawn under a name', () => {
    render(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '12:03' },
        ]}
      />,
    );
    expect(readAnswer()).toBe('false');
  });

  it('measures again when a point gets its time', () => {
    const { rerender } = render(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '' },
        ]}
      />,
    );
    expect(readAnswer()).toBe('true');
    rerender(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '12:03' },
        ]}
      />,
    );
    expect(readAnswer()).toBe('false');
  });

  it('measures again when the line changes, and stops with it', () => {
    const { unmount } = render(
      <Line
        points={[
          { name: 'Pont', time: '' },
          { name: 'Lac', time: '' },
        ]}
      />,
    );
    lineWidth.mockReturnValue(73);
    act(() => {
      for (const announce of room.listeners) announce();
    });
    expect(readAnswer()).toBe('false');
    unmount();
    expect(room.listeners.size).toBe(0);
  });
});
