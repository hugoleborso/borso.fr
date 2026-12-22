import type { Action, ActionType, Refusal } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { BlockerMark } from '@site/components/atoms/BlockerMark';
import { BoardDefs, KEYLINE_FILTER_ID } from '@site/components/atoms/BoardDefs';
import { BuildingMark } from '@site/components/atoms/BuildingMark';
import { CityWallMark } from '@site/components/atoms/CityWallMark';
import { EdgeTarget } from '@site/components/atoms/EdgeTarget';
import { HarvestHintMark } from '@site/components/atoms/HarvestHintMark';
import { MovingRing } from '@site/components/atoms/MovingRing';
import { NumberTokenMark } from '@site/components/atoms/NumberTokenMark';
import { PortWakes } from '@site/components/atoms/PortWakes';
import { RoadMark } from '@site/components/atoms/RoadMark';
import { SandHalo } from '@site/components/atoms/SandHalo';
import { SeaTile } from '@site/components/atoms/SeaTile';
import { ShipMark } from '@site/components/atoms/ShipMark';
import { TargetButton } from '@site/components/atoms/TargetButton';
import { TileTarget } from '@site/components/atoms/TileTarget';
import { VertexTarget } from '@site/components/atoms/VertexTarget';
import { BoardChoice } from '@site/components/molecules/BoardChoice';
import { DefenderMark } from '@site/components/molecules/DefenderMark';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { MerchantMark } from '@site/components/molecules/MerchantMark';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { PirateMark } from '@site/components/molecules/PirateMark';
import { PortCoin } from '@site/components/molecules/PortCoin';
import { RefusedSpotMark } from '@site/components/molecules/RefusedSpotMark';
import {
  type BoardTarget,
  decideTap,
  decideTapOn,
  type HeldChoice,
  type HeldMove,
  readHeldChoice,
  readHeldMove,
  routeTap,
  type TapHandlers,
} from '@site/lib/board/board-targets.core';
import { averagePoints } from '@site/lib/board/board-geometry.core';
import { steerTagsClear } from '@site/lib/board/port-tag-steering.core';
import {
  readChoiceLabelKey,
  readSecondStep,
  readTargetLabelKey,
} from '@site/lib/board/board-labels.core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RefusedSpot } from '@site/lib/refused-spot.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import { composeBoardScene, locateSpot } from './board-scene.core';
import { pickTappedTarget } from './board-viewport.core';
import { measureControlKeepOuts } from './board-camera.core';
import { type BoardTap, useBoardCamera } from './board-camera.hook';

export interface BoardRefusal {
  readonly id: number;
  readonly refusal: Refusal;
  readonly spot: RefusedSpot | null;
}

export interface BoardProps {
  readonly view: SeatView;
  readonly onAction: (action: Action) => void;
  readonly seatColours?: readonly PlayerColour[];
  readonly shownTypes?: ReadonlySet<ActionType> | null;
  readonly refusal?: BoardRefusal | null;
  readonly plans?: readonly PlannedBuild[];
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
}: BoardProps) {
  const { t } = useTranslation('game');
  const [held, setHeld] = useState<HeldMove | null>(null);
  const [choosing, setChoosing] = useState<HeldChoice | null>(null);
  const movingFrom = readHeldMove(held, view.revision);
  const choice = readHeldChoice(choosing, view.revision);
  const scene = useMemo(
    () => composeBoardScene({ view, seatColours, shownTypes, movingFrom, plans }),
    [view, seatColours, shownTypes, movingFrom, plans],
  );
  const { bounds } = scene.layout;
  const handlers: TapHandlers = {
    act: (action) => {
      setHeld(null);
      setChoosing(null);
      onAction(action);
    },
    choose: (actions, moveFrom) => setChoosing({ revision: view.revision, actions, moveFrom }),
    startMove: (from) => {
      setChoosing(null);
      setHeld({ revision: view.revision, from });
    },
    cancelMove: () => setHeld(null),
  };
  const activate = (target: BoardTarget) => routeTap(decideTap(target, movingFrom), handlers);
  const routeTapAt = (tap: BoardTap) => {
    const picked = pickTappedTarget(tap.client, tap.viewport, tap.visible, scene.tappable);
    routeTap(decideTapOn(picked?.target ?? null, movingFrom), handlers);
  };
  const focus = averagePoints(scene.layout.landCentres);
  const camera = useBoardCamera(bounds, focus, routeTapAt);
  const { visible, viewport } = camera;
  const { ports } =
    viewport === null
      ? scene.layout
      : steerTagsClear(scene.layout, measureControlKeepOuts(bounds, focus, viewport));
  const secondStep = readSecondStep(choice?.actions ?? []);
  const labelOf = (target: BoardTarget) => t(readTargetLabelKey(target));
  return (
    <div className="bg-sea-frame border-frame-wood shadow-frame rounded-panel game-surface relative h-full w-full overflow-hidden border-4">
      <svg
        viewBox={`${visible.left} ${visible.top} ${visible.width} ${visible.height}`}
        preserveAspectRatio="xMidYMid meet"
        className="block h-full w-full touch-none"
        role="group"
        aria-label={t('board.label')}
        ref={camera.measureRef}
        {...camera.gestureHandlers}
      >
        <BoardDefs />
        <SandHalo centres={scene.layout.landCentres} />
        {ports.map((port) => (
          <PortWakes key={port.tile} port={port} />
        ))}
        {scene.seaTiles.map((tile) => (
          <SeaTile key={tile.id} centre={tile.centre} />
        ))}
        {scene.paintedTiles.map(({ tile, glyph }) => (
          <PaintedTile key={tile.id} centre={tile.centre} look={tile.look} glyph={glyph} />
        ))}
        {scene.hiddenTiles.map((tile) => (
          <HiddenTile key={tile.id} centre={tile.centre} />
        ))}
        {scene.paintedTiles.flatMap(({ tile }) =>
          tile.numberToken === null
            ? []
            : [<NumberTokenMark key={tile.id} centre={tile.centre} token={tile.numberToken} />],
        )}
        {ports.map((port) => (
          <PortCoin key={port.tile} port={port} />
        ))}
        {scene.targets.tileTargets.map((placed) => (
          <TargetButton
            key={placed.key}
            label={labelOf(placed.target)}
            onActivate={() => activate(placed.target)}
          >
            <TileTarget centre={placed.at} />
          </TargetButton>
        ))}
        <g filter={`url(#${KEYLINE_FILTER_ID})`}>
          {[scene.merchant].flatMap((merchant) =>
            merchant === null
              ? []
              : [<MerchantMark key="merchant" at={merchant.at} paint={merchant.paint} />],
          )}
          {scene.roads.map((road) => (
            <RoadMark key={road.key} edge={road.edge} paint={road.paint} />
          ))}
          {scene.ships.map((ship) => (
            <ShipMark key={ship.key} at={ship.edge.middle} paint={ship.paint} />
          ))}
          {scene.buildings.flatMap((building) =>
            building.hasWall
              ? [<CityWallMark key={`wall-${building.key}`} at={building.at} />]
              : [],
          )}
          {scene.buildings.map((building) => (
            <BuildingMark
              key={building.key}
              kind={building.kind}
              at={building.at}
              paint={building.paint}
            />
          ))}
        </g>
        <g opacity={MARK.plan.opacity} data-plans>
          {scene.plannedRoads.map((road) => (
            <RoadMark key={road.key} edge={road.edge} paint={road.paint} />
          ))}
          {scene.plannedBuildings.map((building) => (
            <BuildingMark
              key={building.key}
              kind={building.kind}
              at={building.at}
              paint={building.paint}
            />
          ))}
        </g>
        {scene.targets.edgeTargets.map((placed) => (
          <TargetButton
            key={placed.key}
            label={labelOf(placed.target)}
            onActivate={() => activate(placed.target)}
          >
            <EdgeTarget edge={placed.edge} />
          </TargetButton>
        ))}
        {scene.defenders.map((defender) => (
          <DefenderMark
            key={defender.key}
            at={defender.at}
            paint={defender.paint}
            isActive={defender.isActive}
          />
        ))}
        {[scene.blocker].flatMap((blocker) =>
          blocker === null
            ? []
            : [<BlockerMark key="blocker" at={blocker.at} size={blocker.size} />],
        )}
        {[scene.pirate].flatMap((pirate) =>
          pirate === null ? [] : [<PirateMark key="pirate" at={pirate} />],
        )}
        {scene.targets.vertexTargets.map((placed) => (
          <TargetButton
            key={placed.key}
            label={labelOf(placed.target)}
            onActivate={() => activate(placed.target)}
          >
            <VertexTarget at={placed.at} />
          </TargetButton>
        ))}
        {scene.targets.hints.map((placed) => (
          <TargetButton
            key={placed.key}
            label={`${labelOf(placed.target)}, ${t('board.harvestHint', { score: placed.hint.score })}`}
            onActivate={() => activate(placed.target)}
          >
            <HarvestHintMark at={placed.at} score={placed.hint.score} isBest={placed.hint.isBest} />
          </TargetButton>
        ))}
        {[scene.movingFrom].flatMap((from) =>
          from === null ? [] : [<MovingRing key="moving" at={from} />],
        )}
        {[locateSpot(scene.layout, refusal?.spot ?? null)].flatMap((spot) =>
          spot === null || refusal === null
            ? []
            : [
                <RefusedSpotMark
                  key={`refused-${refusal.id}`}
                  at={spot}
                  refusal={refusal.refusal}
                />,
              ],
        )}
      </svg>
      {choice === null ? null : (
        <BoardChoice
          actions={choice.actions}
          canStartMove={choice.moveFrom !== null}
          labelOf={(action) => t(readChoiceLabelKey(action))}
          secondStep={{ concept: secondStep.concept, label: t(secondStep.labelKey) }}
          cancelLabel={t('cancel')}
          onPick={handlers.act}
          onStartMove={() => {
            if (choice.moveFrom !== null) handlers.startMove(choice.moveFrom);
          }}
          onDismiss={() => setChoosing(null)}
        />
      )}
    </div>
  );
}
