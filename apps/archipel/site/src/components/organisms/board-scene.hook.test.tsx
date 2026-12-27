// @vitest-environment jsdom
import type { SeatView } from '@domain/views/seat-view.types';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { listBoardTargets } from '@site/lib/board/board-targets.core';
import type { PlayerColour } from '@domain/game-settings.types';
import { buildFixtureView } from './board-fixtures.core';
import { openBoard, openLayout } from './board-opening.core';
import { composeBoardScene } from './board-scene.core';
import { type HeldSpots, type ShownBoard, useBoardScene } from './board-scene.hook';
import type { Viewport } from './board-viewport.core';

const COLOURS: readonly PlayerColour[] = ['red', 'blue', 'orange', 'white'];
const PHONE: Viewport = { left: 0, top: 0, width: 359, height: 400 };
const TABLET: Viewport = { left: 0, top: 0, width: 900, height: 700 };
const NOTHING_HELD: HeldSpots = { moment: 'now', held: null, choosing: null };
const SETUP = buildFixtureView('base-sea', 'setup');
const BIGGER = buildFixtureView('large-sea', 'setup');
const MIDGAME = buildFixtureView('base-sea', 'midgame');

interface ProbeProps {
  readonly shown: ShownBoard;
  readonly spots: HeldSpots;
  readonly viewport: Viewport | null;
}

function show(view: SeatView, change: Partial<ShownBoard> = {}): ShownBoard {
  return { view, seatColours: COLOURS, shownTypes: null, plans: [], awaited: null, ...change };
}

function probe(first: Partial<ProbeProps> & Pick<ProbeProps, 'shown'>) {
  const initialProps: ProbeProps = { spots: NOTHING_HELD, viewport: PHONE, ...first };
  return renderHook(
    ({ shown, spots, viewport }: ProbeProps) => useBoardScene(shown, spots, viewport),
    { initialProps },
  );
}

// @FollowsBlueprint test-hook-probe
describe('useBoardScene', () => {
  it('answers the scene and the opening that the whole view gives, for each view in turn', () => {
    const { result, rerender } = probe({ shown: show(SETUP), viewport: null });
    for (const [view, viewport] of [
      [SETUP, null],
      [SETUP, PHONE],
      [MIDGAME, PHONE],
      [MIDGAME, TABLET],
      [BIGGER, TABLET],
    ] as const) {
      rerender({ shown: show(view), spots: NOTHING_HELD, viewport });
      const scene = composeBoardScene({
        view,
        seatColours: COLOURS,
        shownTypes: null,
        movingFrom: null,
      });
      expect(result.current).toEqual({
        ...openBoard(scene, viewport),
        scene,
        movingFrom: null,
        choice: null,
      });
    }
  });

  it('keeps the middle of the frame for the board of a finished game, which holds no control', () => {
    const watched: SeatView = { ...MIDGAME, viewer: { kind: 'replay' } };
    const { result } = probe({ shown: show(watched) });
    const { layout } = result.current.scene;
    expect(result.current.controls).toEqual([]);
    expect(result.current.opened).toEqual(openLayout(layout, PHONE, false).opened);
  });

  it('answers the very same scene and ports when an equal board comes back', () => {
    const { result, rerender } = probe({ shown: show(MIDGAME) });
    const { scene, ports, controls } = result.current;
    rerender({ shown: structuredClone(show(MIDGAME)), spots: NOTHING_HELD, viewport: PHONE });
    expect(result.current.scene).toBe(scene);
    expect(result.current.ports).toBe(ports);
    expect(result.current.controls).toBe(controls);
  });

  it('keeps the pieces and the ports when only what can be tapped changes', () => {
    const { result, rerender } = probe({ shown: show(SETUP) });
    const { scene, ports } = result.current;
    rerender({
      shown: show(SETUP, { shownTypes: new Set() }),
      spots: NOTHING_HELD,
      viewport: PHONE,
    });
    expect(result.current.scene.tappable).toEqual([]);
    expect(result.current.scene.figures).toBe(scene.figures);
    expect(result.current.ports).toBe(ports);
  });

  it('draws the choice held for this moment, and drops it at the next one', () => {
    const [first] = listBoardTargets(SETUP.legalActions, null, null);
    if (first === undefined) throw new Error('nothing to place');
    const spots: HeldSpots = {
      ...NOTHING_HELD,
      choosing: { moment: 'now', target: first },
    };
    const { result, rerender } = probe({ shown: show(SETUP), spots });
    expect(result.current.choice).toEqual(first);
    expect(result.current.scene.marks.chosenKey).not.toBeNull();
    rerender({ shown: show(SETUP), spots: { ...spots, moment: 'later' }, viewport: PHONE });
    expect(result.current.choice).toBeNull();
    expect(result.current.scene.marks.chosenKey).toBeNull();
  });

  it('lights where a held ship can go for as long as the moment lasts', () => {
    const [from, to] = [3, 4];
    const view: SeatView = { ...MIDGAME, legalActions: [{ type: 'move-ship', from, to }] };
    const held = { moment: 'now', from: { kind: 'edge', edge: from } } as const;
    const { result, rerender } = probe({ shown: show(view) });
    expect(result.current.movingFrom).toBeNull();
    const waiting = result.current.scene.tappable;
    rerender({ shown: show(view), spots: { ...NOTHING_HELD, held }, viewport: PHONE });
    expect(result.current.movingFrom).toEqual(held.from);
    expect(result.current.scene.tappable).not.toEqual(waiting);
    const goal = result.current.scene.tappable.find(({ target }) => target.role !== 'move-source');
    if (goal === undefined) throw new Error('the ship has nowhere to go');
    const choosing = { moment: 'now', target: goal.target };
    rerender({ shown: show(view), spots: { moment: 'now', held, choosing }, viewport: PHONE });
    expect(result.current.choice).toEqual(goal.target);
    rerender({ shown: show(view), spots: { moment: 'later', held, choosing }, viewport: PHONE });
    expect(result.current.movingFrom).toBeNull();
    expect(result.current.scene.tappable).toEqual(waiting);
  });
});
