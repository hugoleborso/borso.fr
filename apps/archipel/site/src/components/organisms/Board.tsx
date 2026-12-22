import type { Action, ActionType } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { BoardChoice } from '@site/components/molecules/BoardChoice';
import {
  type BoardTarget,
  decideTap,
  decideTapOn,
  listBoardTargets,
  routeTap,
  type TapHandlers,
} from '@site/lib/board/board-targets.core';
import {
  type HeldChoice,
  type HeldMove,
  readHeldChoice,
  readHeldMove,
} from '@site/lib/board/board-holding.core';
import { averagePoints } from '@site/lib/board/board-geometry.core';
import { steerTagsClear } from '@site/lib/board/port-tag-steering.core';
import {
  readChoiceLabelKey,
  readSecondStep,
  readTargetLabelKey,
} from '@site/lib/board/board-labels.core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAreFigureImagesReady } from '@site/lib/board/figure-images.store';
import { readDecisionMoment } from '@site/lib/decision-moment.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { BoardDrawing, type BoardRefusal } from './BoardDrawing';
import { BoardFrame } from './BoardFrame';
import { composeBoardScene } from './board-scene.core';
import { pickTappedTarget } from './board-viewport.core';
import { measureControlKeepOuts } from './board-camera.core';
import { type BoardTap, useMeasuredViewport } from './board-camera.hook';

export interface BoardProps {
  readonly view: SeatView;
  readonly onAction: (action: Action) => void;
  readonly seatColours?: readonly PlayerColour[];
  readonly shownTypes?: ReadonlySet<ActionType> | null;
  readonly refusal?: BoardRefusal | null;
  readonly plans?: readonly PlannedBuild[];
  readonly awaited?: Action | null;
}

const NO_COLOURS: readonly PlayerColour[] = [];
const NO_PLANS: readonly PlannedBuild[] = [];

// @FollowsBlueprint organism-presentational
export function Board({
  view,
  onAction,
  seatColours = NO_COLOURS,
  shownTypes = null,
  refusal = null,
  plans = NO_PLANS,
  awaited = null,
}: BoardProps) {
  const { t } = useTranslation('game');
  const [held, setHeld] = useState<HeldMove | null>(null);
  const [choosing, setChoosing] = useState<HeldChoice | null>(null);
  const moment = readDecisionMoment(view);
  const { legalActions } = view;
  const movingFrom = useMemo(
    () => readHeldMove(held, moment, listBoardTargets(legalActions, shownTypes, null)),
    [held, moment, legalActions, shownTypes],
  );
  const choice = useMemo(
    () => readHeldChoice(choosing, moment, listBoardTargets(legalActions, shownTypes, movingFrom)),
    [choosing, moment, legalActions, shownTypes, movingFrom],
  );
  if (held !== null && movingFrom === null) setHeld(null);
  if (choosing !== null && choice === null) setChoosing(null);
  const scene = useMemo(
    () => composeBoardScene({ view, seatColours, shownTypes, movingFrom, choice, plans, awaited }),
    [view, seatColours, shownTypes, movingFrom, choice, plans, awaited],
  );
  const { bounds } = scene.layout;
  const handlers: TapHandlers = {
    act: (action) => {
      setHeld(null);
      setChoosing(null);
      onAction(action);
    },
    choose: (target) => setChoosing({ moment, target }),
    startMove: (from) => {
      setChoosing(null);
      setHeld({ moment, from });
    },
    cancelMove: () => setHeld(null),
  };
  const activate = (target: BoardTarget) => routeTap(decideTap(target), handlers);
  const areImagesReady = useAreFigureImagesReady();
  const routeTapAt = (tap: BoardTap) => {
    if (!areImagesReady) return;
    const picked = pickTappedTarget(tap.client, tap.viewport, tap.visible, scene.tappable);
    routeTap(decideTapOn(picked?.target ?? null), handlers);
  };
  const focus = averagePoints(scene.layout.landCentres);
  const measured = useMeasuredViewport();
  const { ports } =
    measured.viewport === null
      ? scene.layout
      : steerTagsClear(scene.layout, measureControlKeepOuts(bounds, focus, measured.viewport));
  const secondStep = readSecondStep(choice?.actions ?? []);
  return (
    <div className="bg-sea-frame border-frame-wood shadow-frame rounded-panel game-surface relative h-full w-full overflow-hidden border-4">
      <BoardFrame
        bounds={bounds}
        focus={focus}
        measured={measured}
        label={t('board.label')}
        onTap={routeTapAt}
      >
        {areImagesReady ? (
          <BoardDrawing
            scene={scene}
            ports={ports}
            refusal={refusal}
            labelOf={(target) => t(readTargetLabelKey(target))}
            onActivate={activate}
          />
        ) : null}
      </BoardFrame>
      {choice === null ? null : (
        <BoardChoice
          actions={choice.actions}
          canStartMove={choice.canStartMove}
          labelOf={(action) => t(readChoiceLabelKey(action))}
          secondStep={{ concept: secondStep.concept, label: t(secondStep.labelKey) }}
          cancelLabel={t('cancel')}
          onPick={handlers.act}
          onStartMove={() => handlers.startMove(choice.address)}
          onDismiss={() => setChoosing(null)}
        />
      )}
    </div>
  );
}
