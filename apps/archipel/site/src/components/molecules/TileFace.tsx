import { NumberTokenMark } from '@site/components/atoms/NumberTokenMark';
import { SeaTile } from '@site/components/atoms/SeaTile';
import { HiddenTile } from '@site/components/molecules/HiddenTile';
import { PaintedTile } from '@site/components/molecules/PaintedTile';
import { readGlyphConcept } from '@site/lib/board/board-drawing.utils';
import type { TileLayout } from '@site/lib/board/board-layout.core';

interface TileFaceProps {
  readonly tile: TileLayout;
  readonly smallestFont: number;
}

// @FollowsBlueprint molecule-presentational
export function TileFace({ tile, smallestFont }: TileFaceProps) {
  const { centre, look, numberToken } = tile;
  const glyph = readGlyphConcept(look);
  if (look === 'sea') return <SeaTile centre={centre} />;
  if (look === 'hidden' || glyph === null) return <HiddenTile centre={centre} />;
  return (
    <>
      <PaintedTile centre={centre} look={look} glyph={glyph} />
      {numberToken === null ? null : (
        <NumberTokenMark centre={centre} token={numberToken} smallestFont={smallestFont} />
      )}
    </>
  );
}
