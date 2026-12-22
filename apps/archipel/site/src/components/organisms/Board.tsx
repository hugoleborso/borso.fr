import type { Action, ActionType } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { BoardChoice } from '@site/components/molecules/BoardChoice';
import {
  type BoardTarget,
  decideTapOn,
  routeTap,
  type TapHandlers,
} from '@site/lib/board/board-targets.core';
import type { HeldChoice, HeldMove } from '@site/lib/board/board-holding.core';
import {
  readChoiceLabelKey,
  readSecondStep,
  readTargetLabelKey,
} from '@site/lib/board/board-labels.core';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAreFigureImagesReady } from '@site/lib/board/figure-images.store';
import { useKeptValue } from '@site/lib/kept-value.hook';
import { readDecisionMoment } from '@site/lib/decision-moment.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { BoardDrawing, type BoardRefusal } from './BoardDrawing';
import { BoardFrame } from './BoardFrame';
import { findTargetByKey } from './board-scene.core';
import { useBoardScene } from './board-scene.hook';
import { pickTappedTarget } from './board-viewport.core';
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
  const measured = useMeasuredViewport();
  const { scene, movingFrom, choice, opened, smallestFont, ports } = useBoardScene(
    { view, seatColours, shownTypes, plans, awaited },
    { moment, held, choosing },
    measured.viewport,
  );
  if (held !== null && movingFrom === null) setHeld(null);
  if (choosing !== null && choice === null) setChoosing(null);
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
  const activate = (key: string) =>
    routeTap(decideTapOn(findTargetByKey(scene.tappable, key)), handlers);
  const labelOf = useCallback((target: BoardTarget) => t(readTargetLabelKey(target)), [t]);
  const shownRefusal = useKeptValue(refusal);
  const areImagesReady = useAreFigureImagesReady();
  const routeTapAt = (tap: BoardTap) => {
    if (!areImagesReady) return;
    const picked = pickTappedTarget(tap.client, tap.viewport, tap.visible, scene.tappable);
    routeTap(decideTapOn(picked?.target ?? null), handlers);
  };
  const secondStep = readSecondStep(choice?.actions ?? []);
  return (
    <div className="bg-sea-frame border-frame-wood shadow-frame rounded-panel game-surface relative h-full w-full overflow-hidden border-4">
      <BoardFrame
        bounds={opened}
        measured={measured}
        label={t('board.label')}
        onTap={routeTapAt}
        onActivate={activate}
      >
        {areImagesReady ? (
          <BoardDrawing
            scene={scene}
            ports={ports}
            smallestFont={smallestFont}
            refusal={shownRefusal}
            labelOf={labelOf}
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
