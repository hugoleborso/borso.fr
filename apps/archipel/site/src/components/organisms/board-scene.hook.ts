import type { Action, ActionType } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  type HeldChoice,
  type HeldMove,
  readHeldChoice,
  readHeldMove,
} from '@site/lib/board/board-holding.core';
import {
  type BoardAddress,
  type BoardTarget,
  listBoardTargets,
} from '@site/lib/board/board-targets.core';
import { useKeptValue } from '@site/lib/kept-value.hook';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { useMemo } from 'react';
import { openBoard, openLayout, type OpenedBoard } from './board-opening.core';
import { type BoardScene, composeBoardScene, layOutView, readDrawnView } from './board-scene.core';
import type { Viewport } from './board-viewport.core';

export interface ShownBoard {
  readonly view: SeatView;
  readonly seatColours: readonly PlayerColour[];
  readonly shownTypes: ReadonlySet<ActionType> | null;
  readonly plans: readonly PlannedBuild[];
  readonly awaited: Action | null;
  readonly areHints?: boolean;
}

export interface HeldSpots {
  readonly moment: string;
  readonly held: HeldMove | null;
  readonly choosing: HeldChoice | null;
}

export interface ShownScene extends OpenedBoard {
  readonly scene: BoardScene;
  readonly movingFrom: BoardAddress | null;
  readonly choice: BoardTarget | null;
}

// @FollowsBlueprint hook-stateful-helper
export function useBoardScene(
  { view, seatColours, shownTypes, plans, awaited, areHints }: ShownBoard,
  { moment, held, choosing }: HeldSpots,
  viewport: Viewport | null,
): ShownScene {
  const shown = useKeptValue({
    view: readDrawnView(view, shownTypes),
    seatColours,
    plans,
    awaited,
    areHints,
  });
  const { board, settings, legalActions, viewer } = shown.view;
  const hasControls = viewer.kind !== 'replay';
  const movingFrom = useMemo(
    () => readHeldMove(held, moment, listBoardTargets(legalActions, null, null)),
    [held, moment, legalActions],
  );
  const choice = useMemo(
    () => readHeldChoice(choosing, moment, listBoardTargets(legalActions, null, movingFrom)),
    [choosing, moment, legalActions, movingFrom],
  );
  const layout = useMemo(() => layOutView({ settings, board }), [settings, board]);
  const composed = useMemo(
    () => composeBoardScene({ ...shown, shownTypes: null, movingFrom, choice }, layout),
    [shown, movingFrom, choice, layout],
  );
  const { drawsSea } = composed;
  const { figures, merchant } = useKeptValue({
    figures: composed.figures,
    merchant: composed.merchant,
  });
  const scene = useMemo(() => ({ ...composed, figures, merchant }), [composed, figures, merchant]);
  const opening = useMemo(
    () => openLayout(layout, viewport, hasControls),
    [layout, viewport, hasControls],
  );
  const opened = useMemo(
    () => openBoard({ layout, drawsSea, figures, merchant }, viewport, opening),
    [layout, drawsSea, figures, merchant, viewport, opening],
  );
  return { ...opening, ports: useKeptValue(opened.ports), scene, movingFrom, choice };
}
