import { NumberTokenMark } from '@site/components/molecules/NumberTokenMark';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { isPaintedTile, type TileLayout } from '@site/lib/board/board-layout.core';

interface TileFaceProps {
  readonly tile: TileLayout;
  readonly tokenRadius: number;
  readonly smallestFont: number;
}

// @FollowsBlueprint molecule-presentational
export function TileFace({ tile, tokenRadius, smallestFont }: TileFaceProps) {
  const { centre, numberToken } = tile;
  if (!isPaintedTile(tile)) return <HiddenTile centre={centre} />;
  return (
    <>
      <PaintedTile centre={centre} look={tile.look} />
      {numberToken === null ? null : (
        <NumberTokenMark
          centre={centre}
          token={numberToken}
          radius={tokenRadius}
          smallestFont={smallestFont}
        />
      )}
    </>
  );
}
