import { NumberTokenMark } from '@site/components/atoms/NumberTokenMark';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { isPaintedTile, type TileLayout } from '@site/lib/board/board-layout.core';

interface TileFaceProps {
  readonly tile: TileLayout;
  readonly smallestFont: number;
}

// @FollowsBlueprint molecule-presentational
export function TileFace({ tile, smallestFont }: TileFaceProps) {
  const { centre, numberToken } = tile;
  if (!isPaintedTile(tile)) return <HiddenTile centre={centre} />;
  return (
    <>
      <PaintedTile centre={centre} look={tile.look} />
      {numberToken === null ? null : (
        <NumberTokenMark centre={centre} token={numberToken} smallestFont={smallestFont} />
      )}
    </>
  );
}
