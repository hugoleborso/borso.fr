// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n';
import type { TimelineNode } from './station-timeline.core';
import { StationTimeline } from './StationTimeline';

const room = vi.hoisted(() => ({ characterWidth: 6, listeners: new Set<() => void>() }));

vi.mock('../../lib/text-room.adapter', () => ({
  measureTextWidth: (text: string) => text.length * room.characterWidth,
  watchTextRoom: (_line: HTMLElement, onChange: () => void) => {
    room.listeners.add(onChange);
    return () => room.listeners.delete(onChange);
  },
}));

const LINE_WIDTH_PX = 160;

const NODES: readonly TimelineNode[] = [
  ['start', '', '2027-05-01T10:00:00.000Z', 'passed'] as const,
  ['s1', 'Le Pont', '2027-05-01T10:12:00.000Z', 'passed'] as const,
  ['s2', 'La Plage', null, 'next'] as const,
  ['finish', '', null, 'ahead'] as const,
].map(([key, name, passedAt, state], index) => ({
  key,
  kind: key === 'start' || key === 'finish' ? key : 'station',
  name,
  distanceMeters: index * 1_000,
  passedAt,
  state,
}));

function listShownNames(): readonly string[] {
  return ['Départ', 'Le Pont', 'La Plage', 'Arrivée'].filter(
    (name) => !screen.getByText(name).className.includes('sr-only'),
  );
}

// @FollowsBlueprint test-component-render
describe('StationTimeline', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  beforeEach(() => {
    room.characterWidth = 6;
    vi.spyOn(HTMLOListElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, LINE_WIDTH_PX, 0),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('names every point while no word would break', () => {
    render(<StationTimeline nodes={NODES} loopIndex={1} />);
    expect(listShownNames()).toEqual(['Départ', 'Le Pont', 'La Plage', 'Arrivée']);
  });

  it('names only the points around the runner when a word would break', () => {
    room.characterWidth = 7;
    render(<StationTimeline nodes={NODES} loopIndex={1} />);
    expect(listShownNames()).toEqual(['Le Pont', 'La Plage']);
  });

  it('measures again when the line or its font changes', () => {
    room.characterWidth = 7;
    render(<StationTimeline nodes={NODES} loopIndex={1} />);
    room.characterWidth = 6;
    act(() => {
      for (const announce of room.listeners) announce();
    });
    expect(listShownNames()).toHaveLength(NODES.length);
  });
});
