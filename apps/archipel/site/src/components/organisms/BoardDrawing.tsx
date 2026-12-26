import type { PlayerColour } from '@domain/game-settings.types';
import type { Refusal } from '@domain/action.types';
import { BoardDefs } from '@site/components/atoms/BoardDefs';
import { BoardVeil } from '@site/components/atoms/BoardVeil';
import { BrassDisc } from '@site/components/atoms/BrassDisc';
import { BrassRound } from '@site/components/atoms/BrassRound';
import { BrassTile } from '@site/components/atoms/BrassTile';
import { EdgeGlow } from '@site/components/atoms/EdgeGlow';
import { LampTile } from '@site/components/atoms/LampTile';
import { LiftedTile } from '@site/components/atoms/LiftedTile';
import { LitSea } from '@site/components/atoms/LitSea';
import { NumberTokenMark } from '@site/components/atoms/NumberTokenMark';
import { OffTokensClip } from '@site/components/atoms/OffTokensClip';
import { PortPiers } from '@site/components/atoms/PortPiers';
import { ShipFoam } from '@site/components/atoms/ShipFoam';
import { Shoreline } from '@site/components/atoms/Shoreline';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { MarkedSpot } from '@site/components/molecules/MarkedSpot';
import { MerchantMark } from '@site/components/molecules/MerchantMark';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { PlacedFigureMark } from '@site/components/molecules/PlacedFigureMark';
import { FigureShadows } from '@site/components/molecules/FigureShadows';
import { PortShip } from '@site/components/molecules/PortShip';
import { RefusedSpotMark } from '@site/components/molecules/RefusedSpotMark';
import { SandBed } from '@site/components/molecules/SandBed';
import { SpotHint } from '@site/components/atoms/SpotHint';
import { TileFace } from '@site/components/molecules/TileFace';
import { measureTokenRadius } from '@site/lib/board/board-legibility.core';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import type { BoardTarget } from '@site/lib/board/board-targets.core';
import type { RefusedSpot } from '@site/lib/refused-spot.core';
import { isLiftedFigure, listAfloat, listFarToNear, listUpright } from './board-figures.core';
import { locateSpot } from './board-places.core';
import type { TileMark } from './board-marks.core';
import type { BoardScene } from './board-scene.core';
import { memo } from 'react';

export interface BoardRefusal {
  readonly id: number;
  readonly refusal: Refusal;
  readonly spot: RefusedSpot | null;
}

interface BoardDrawingProps {
  readonly scene: BoardScene;
  readonly ports: readonly PortLayout[];
  readonly smallestFont: number;
  readonly refusal: BoardRefusal | null;
  readonly ownColour: PlayerColour | null;
  readonly labelOf: (target: BoardTarget) => string;
}

interface LampSpotProps {
  readonly mark: TileMark;
  readonly smallestFont: number;
}

function LampSpot({ mark: { tile, isChosen }, smallestFont }: LampSpotProps) {
  if (!isChosen) return <LampTile centre={tile.centre} />;
  if (tile.look === 'sea') return <LitSea centre={tile.centre} />;
  return (
    <LiftedTile centre={tile.centre}>
      <TileFace tile={tile} smallestFont={smallestFont} />
    </LiftedTile>
  );
}

// @FollowsBlueprint organism-presentational
export const BoardDrawing = memo(function BoardDrawing({
  scene,
  ports,
  smallestFont,
  refusal,
  ownColour,
  labelOf,
}: BoardDrawingProps) {
  const { figures, marks, merchant } = scene;
  const upright = listUpright(figures);
  const brassTiles = marks.tiles.filter((mark) => mark.treatment === 'brass');
  const lampTiles = marks.tiles.filter((mark) => mark.treatment === 'lamp');
  const moored = ports.map(({ tile, ship, scale }) => ({
    key: `port-${tile}`,
    sprite: 'port-ship' as const,
    at: ship,
    scale,
  }));
  const refusedAt = locateSpot(scene.layout, refusal?.spot ?? null);
  return (
    <>
      <BoardDefs />
      <OffTokensClip
        radius={measureTokenRadius(smallestFont)}
        tokens={scene.paintedTiles.flatMap((tile) =>
          tile.numberToken === null ? [] : [tile.centre],
        )}
      />
      <Shoreline landCentres={scene.layout.landCentres} />
      <SandBed landCentres={scene.layout.landCentres} />
      {scene.paintedTiles.map((tile) => (
        <PaintedTile key={tile.id} centre={tile.centre} look={tile.look} />
      ))}
      {scene.hiddenTiles.map((tile) => (
        <HiddenTile key={tile.id} centre={tile.centre} />
      ))}
      {ports.map((port) => (
        <PortPiers key={port.tile} port={port} />
      ))}
      {brassTiles.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <BrassTile centre={mark.tile.centre} isChosen={mark.isChosen} />
        </MarkedSpot>
      ))}
      {scene.paintedTiles.flatMap((tile) =>
        tile.numberToken === null
          ? []
          : [
              <NumberTokenMark
                key={tile.id}
                centre={tile.centre}
                token={tile.numberToken}
                smallestFont={smallestFont}
              />,
            ],
      )}
      {listAfloat(figures).map((vessel) => (
        <ShipFoam key={vessel.key} at={vessel.at} />
      ))}
      {marks.isDimmed ? <BoardVeil litTiles={lampTiles.map((mark) => mark.tile.centre)} /> : null}
      {lampTiles.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <LampSpot mark={mark} smallestFont={smallestFont} />
        </MarkedSpot>
      ))}
      {marks.edges.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <EdgeGlow edge={mark.edge} reach={mark.reach} />
        </MarkedSpot>
      ))}
      <FigureShadows figures={figures.roads} />
      {figures.roads.map((road) => (
        <PlacedFigureMark
          key={road.key}
          figure={road}
          isLifted={isLiftedFigure(road, marks.chosenKey)}
        />
      ))}
      {marks.discs.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <BrassDisc at={mark.at} sprite={mark.sprite} isChosen={mark.isChosen} />
        </MarkedSpot>
      ))}
      <FigureShadows figures={[...figures.standing, ...moored]} />
      <FigureShadows figures={figures.blockers} fallsOnTokens />
      {listFarToNear(upright, ports).map((standing) => {
        const isPort = standing.kind === 'port';
        return isPort ? (
          <PortShip
            key={`port-${standing.port.tile}`}
            port={standing.port}
            smallestFont={smallestFont}
          />
        ) : (
          <PlacedFigureMark
            key={standing.figure.key}
            figure={standing.figure}
            isLifted={isLiftedFigure(standing.figure, marks.chosenKey)}
          />
        );
      })}
      {merchant === null ? null : <MerchantMark at={merchant.at} paint={merchant.paint} />}
      {marks.rounds.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <BrassRound at={mark.at} />
          {mark.isChosen ? <SpotHint at={mark.at} isChosen /> : null}
        </MarkedSpot>
      ))}
      {marks.hints.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} labelOf={labelOf}>
          <SpotHint at={mark.at} isChosen={mark.isChosen} />
        </MarkedSpot>
      ))}
      {refusedAt === null || refusal === null ? null : (
        <RefusedSpotMark
          key={`refused-${refusal.id}`}
          at={refusedAt}
          refusal={refusal.refusal}
          colour={ownColour}
        />
      )}
    </>
  );
});
