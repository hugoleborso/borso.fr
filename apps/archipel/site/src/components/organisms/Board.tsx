import type { Action, ActionType } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { SeaVeil } from '@site/components/atoms/SeaVeil';
import { TurnFrame } from '@site/components/atoms/TurnFrame';
import { BoardChoice } from '@site/components/molecules/BoardChoice';
import {
  type BoardTarget,
  decideTapOn,
  type PressManner,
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
import { selectOwnColour } from '@site/lib/panel-status.core';
import { useKeptValue } from '@site/lib/kept-value.hook';
import { readDecisionMoment } from '@site/lib/decision-moment.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { lightTurn } from '@site/lib/turn-light.core';
import { BoardDrawing, type BoardRefusal } from './BoardDrawing';
import { BoardFrame } from './BoardFrame';
import { placeBubble } from './board-bubble.core';
import { locateAddress } from './board-places.core';
import { findTargetByKey, isSeaVeiled } from './board-scene.core';
import { useBoardScene } from './board-scene.hook';
import { pickTappedTarget } from './board-viewport.core';
import { type BoardTap, useMeasuredViewport } from './board-camera.hook';

export interface BoardProps {
  readonly view: SeatView;
  readonly onAction: (action: Action) => void;
  readonly seatColours?: readonly PlayerColour[];
  readonly shownTypes?: ReadonlySet<ActionType> | null;
  readonly manner?: PressManner;
  readonly refusal?: BoardRefusal | null;
  readonly plans?: readonly PlannedBuild[];
  readonly awaited?: Action | null;
}

const HINT_REACH = 0;
const NO_COLOURS: readonly PlayerColour[] = [];
const NO_PLANS: readonly PlannedBuild[] = [];

// @FollowsBlueprint organism-presentational
export function Board({
  view,
  onAction,
  seatColours = NO_COLOURS,
  shownTypes = null,
  manner = 'place',
  refusal = null,
  plans = NO_PLANS,
  awaited = null,
}: BoardProps) {
  const { t } = useTranslation('game');
  const [held, setHeld] = useState<HeldMove | null>(null);
  const [choosing, setChoosing] = useState<HeldChoice | null>(null);
  const moment = readDecisionMoment(view);
  const measured = useMeasuredViewport();
  const { scene, movingFrom, choice, opened, smallestFont, tokenRadius, ports } = useBoardScene(
    { view, seatColours, shownTypes, plans, awaited, areHints: manner === 'hint' },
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
    letGo: () => setChoosing(null),
  };
  const activate = (key: string) =>
    routeTap(decideTapOn(findTargetByKey(scene.tappable, key), manner), handlers);
  const labelOf = useCallback((target: BoardTarget) => t(readTargetLabelKey(target)), [t]);
  const shownRefusal = useKeptValue(refusal);
  const areImagesReady = useAreFigureImagesReady();
  const routeTapAt = (tap: BoardTap) => {
    if (!areImagesReady) return;
    const leastReach = manner === 'hint' ? HINT_REACH : undefined;
    const picked = pickTappedTarget(
      tap.client,
      tap.viewport,
      tap.visible,
      scene.tappable,
      leastReach,
    );
    routeTap(decideTapOn(picked?.target ?? null, manner), handlers);
  };
  const secondStep = readSecondStep(choice?.actions ?? []);
  const ownColour = selectOwnColour(view, seatColours);
  const light = lightTurn(view, seatColours);
  const isVeiled = isSeaVeiled(scene, areImagesReady);
  return (
    <div className="game-surface relative h-full w-full">
      {isVeiled ? <SeaVeil /> : null}
      <div className="absolute -inset-1 overflow-clip">
        <div className="absolute inset-1" data-board data-testid="board">
          <BoardFrame
            bounds={opened}
            land={scene.layout.shoreCentres}
            measured={measured}
            label={t('board.label')}
            onTap={routeTapAt}
            onActivate={activate}
            renderOver={
              choice === null
                ? null
                : ({ visible, viewport }) => (
                    <BoardChoice
                      actions={choice.actions}
                      colour={ownColour}
                      place={placeBubble(
                        locateAddress(scene.layout, choice.address),
                        choice.actions.length + Number(choice.canStartMove),
                        visible,
                        viewport,
                        choice.address.kind,
                      )}
                      canStartMove={choice.canStartMove}
                      labelOf={(action) => t(readChoiceLabelKey(action))}
                      secondStep={{ concept: secondStep.concept, label: t(secondStep.labelKey) }}
                      onPick={handlers.act}
                      onStartMove={() => handlers.startMove(choice.address)}
                      onDismiss={handlers.letGo}
                    />
                  )
            }
          >
            {areImagesReady ? (
              <BoardDrawing
                scene={scene}
                ports={ports}
                smallestFont={smallestFont}
                tokenRadius={tokenRadius}
                refusal={shownRefusal}
                ownColour={ownColour}
                labelOf={labelOf}
              />
            ) : null}
          </BoardFrame>
        </div>
      </div>
      {light === null ? null : <TurnFrame key={light.seat} fill={light.fill} />}
    </div>
  );
}
