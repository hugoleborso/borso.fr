import { describe, expect, it } from 'vitest';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { type PanelState, projectPanels } from './game-screen.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import { paintSeat, selectOwnColour, selectPanelStatusIcon } from './panel-status.core';

function makePanel(change: Partial<PanelState>): PanelState {
  const [panel] = projectPanels(makeFixtureCache());
  if (panel === undefined) throw new RangeError('The fixture has no seat');
  return {
    ...panel,
    isActive: false,
    isAwaited: false,
    isConnected: true,
    isMovingBlocker: false,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectPanelStatusIcon', () => {
  it('shows the answer before anything else', () => {
    expect(selectPanelStatusIcon(makePanel({ answer: 'accept', isTakenOver: true }))).toBe(
      'marker.accept',
    );
    expect(selectPanelStatusIcon(makePanel({ answer: 'counter' }))).toBe('action.offer-trade');
  });

  it('marks the blocker mover before a takeover or an absence', () => {
    expect(
      selectPanelStatusIcon(
        makePanel({ answer: null, isMovingBlocker: true, isTakenOver: true, isConnected: false }),
      ),
    ).toBe('marker.blocker');
  });

  it('then shows a takeover, an absence and a seat being waited for', () => {
    expect(selectPanelStatusIcon(makePanel({ answer: null, isTakenOver: true }))).toBe(
      'bot-level.casual',
    );
    expect(selectPanelStatusIcon(makePanel({ answer: null, isConnected: false }))).toBe(
      'ui.disconnected',
    );
    expect(
      selectPanelStatusIcon(makePanel({ answer: null, hasVotedDone: true, isActive: true })),
    ).toBe('action.vote-done');
    expect(
      selectPanelStatusIcon(makePanel({ answer: null, isActive: true, isAwaited: true })),
    ).toBeNull();
    expect(selectPanelStatusIcon(makePanel({ answer: null, isAwaited: true }))).toBe(
      'marker.clock',
    );
    expect(selectPanelStatusIcon(makePanel({ answer: null }))).toBeNull();
  });
});

describe('paintSeat', () => {
  it('paints a seat in the colour of its panel, and nothing for a seat with no panel', () => {
    const panels = projectPanels(makeFixtureCache());
    expect(paintSeat(panels, 1)).toEqual(paintPlayerColour('blue'));
    expect(paintSeat(panels, 5)).toBeNull();
  });
});

describe('selectOwnColour', () => {
  it('reads the colour of the viewer, and none for a spectator', () => {
    const colours = ['white', 'blue'] as const;
    expect(selectOwnColour(makeFixtureView(), colours)).toBe('white');
    expect(selectOwnColour(makeFixtureView({}, { kind: 'spectator' }), colours)).toBeNull();
  });
});
