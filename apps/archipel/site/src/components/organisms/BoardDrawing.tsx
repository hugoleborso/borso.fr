import type { Refusal } from '@domain/action.types';
import { BoardDefs } from '@site/components/atoms/BoardDefs';
import { BoardVeil } from '@site/components/atoms/BoardVeil';
import { BrassDisc } from '@site/components/atoms/BrassDisc';
import { BrassRound } from '@site/components/atoms/BrassRound';
import { BrassTile } from '@site/components/atoms/BrassTile';
import { EdgeGlow } from '@site/components/atoms/EdgeGlow';
import { LampTile } from '@site/components/atoms/LampTile';
import { LiftedTile } from '@site/components/atoms/LiftedTile';
import { NumberTokenMark } from '@site/components/atoms/NumberTokenMark';
import { OffTokensClip } from '@site/components/atoms/OffTokensClip';
import { PortWakes } from '@site/components/atoms/PortWakes';
import { SandHalo } from '@site/components/atoms/SandHalo';
import { ShipFoam } from '@site/components/atoms/ShipFoam';
import { SeaTile } from '@site/components/atoms/SeaTile';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { MarkedSpot } from '@site/components/molecules/MarkedSpot';
import { MerchantMark } from '@site/components/molecules/MerchantMark';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { PlacedFigureMark } from '@site/components/molecules/PlacedFigureMark';
import { FigureShadows } from '@site/components/molecules/FigureShadows';
import { PortCoin } from '@site/components/molecules/PortCoin';
import { RefusedSpotMark } from '@site/components/molecules/RefusedSpotMark';
import { TileFace } from '@site/components/molecules/TileFace';
import { measureTokenRadius } from '@site/lib/board/board-legibility.core';
import type { PortLayout } from '@site/lib/board/board-layout.core';
import type { BoardTarget } from '@site/lib/board/board-targets.core';
import type { RefusedSpot } from '@site/lib/refused-spot.core';
import { isLiftedFigure, listAfloat, listUpright } from './board-figures.core';
import { locateSpot } from './board-places.core';
import type { BoardScene } from './board-scene.core';
import { Fragment } from 'react';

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
  readonly labelOf: (target: BoardTarget) => string;
  readonly onActivate: (target: BoardTarget) => void;
}

// @FollowsBlueprint organism-presentational
export function BoardDrawing({
  scene,
  ports,
  smallestFont,
  refusal,
  labelOf,
  onActivate,
}: BoardDrawingProps) {
  const { figures, marks, merchant } = scene;
  const upright = listUpright(figures);
  const brassTiles = marks.tiles.filter((mark) => mark.treatment === 'brass');
  const lampTiles = marks.tiles.filter((mark) => mark.treatment === 'lamp');
  const refusedAt = locateSpot(scene.layout, refusal?.spot ?? null);
  const spotProps = { labelOf, onActivate };
  return (
    <>
      <BoardDefs />
      <OffTokensClip
        radius={measureTokenRadius(smallestFont)}
        tokens={scene.paintedTiles.flatMap(({ tile }) =>
          tile.numberToken === null ? [] : [tile.centre],
        )}
      />
      <SandHalo centres={scene.layout.landCentres} />
      {scene.seaTiles.map((tile) => (
        <SeaTile key={tile.id} centre={tile.centre} />
      ))}
      {ports.map((port) => (
        <PortWakes key={port.tile} port={port} />
      ))}
      {scene.paintedTiles.map(({ tile, glyph }) => (
        <PaintedTile key={tile.id} centre={tile.centre} look={tile.look} glyph={glyph} />
      ))}
      {scene.hiddenTiles.map((tile) => (
        <HiddenTile key={tile.id} centre={tile.centre} />
      ))}
      {brassTiles.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} {...spotProps}>
          <BrassTile centre={mark.tile.centre} isChosen={mark.isChosen} />
        </MarkedSpot>
      ))}
      {scene.paintedTiles.flatMap(({ tile }) =>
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
      {ports.map((port) => (
        <PortCoin key={port.tile} port={port} />
      ))}
      {listAfloat(figures).map((vessel) => (
        <ShipFoam key={vessel.key} at={vessel.at} />
      ))}
      {marks.isDimmed ? <BoardVeil litTiles={lampTiles.map((mark) => mark.tile.centre)} /> : null}
      {lampTiles.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} {...spotProps}>
          {mark.isChosen ? (
            <LiftedTile centre={mark.tile.centre}>
              <TileFace tile={mark.tile} smallestFont={smallestFont} />
              {ports
                .filter((port) => port.tile === mark.tile.id)
                .map((port) => (
                  <Fragment key={port.tile}>
                    <PortWakes port={port} />
                    <PortCoin port={port} />
                  </Fragment>
                ))}
            </LiftedTile>
          ) : (
            <LampTile centre={mark.tile.centre} />
          )}
        </MarkedSpot>
      ))}
      {marks.edges.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} {...spotProps}>
          <EdgeGlow edge={mark.edge} reach={mark.reach} />
        </MarkedSpot>
      ))}
      {merchant === null ? null : <MerchantMark at={merchant.at} paint={merchant.paint} />}
      <FigureShadows figures={figures.roads} />
      {figures.roads.map((road) => (
        <PlacedFigureMark
          key={road.key}
          figure={road}
          isLifted={isLiftedFigure(road, marks.chosenKey)}
        />
      ))}
      {marks.discs.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} {...spotProps}>
          <BrassDisc at={mark.at} sprite={mark.sprite} isChosen={mark.isChosen} />
        </MarkedSpot>
      ))}
      <FigureShadows figures={upright} />
      {upright.map((figure) => (
        <PlacedFigureMark
          key={figure.key}
          figure={figure}
          isLifted={isLiftedFigure(figure, marks.chosenKey)}
        />
      ))}
      {marks.rounds.map((mark) => (
        <MarkedSpot key={mark.key} target={mark.target} {...spotProps}>
          <BrassRound at={mark.at} />
        </MarkedSpot>
      ))}
      {refusedAt === null || refusal === null ? null : (
        <RefusedSpotMark key={`refused-${refusal.id}`} at={refusedAt} refusal={refusal.refusal} />
      )}
    </>
  );
}
