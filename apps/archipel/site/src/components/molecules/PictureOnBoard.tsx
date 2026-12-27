import type { ReactNode } from 'react';
import { AtlasImage } from '@site/components/atoms/AtlasImage';
import type { AtlasCut } from '@site/lib/board/figure-atlas.core';
import { TILE_SHEET_SOURCE, useAreTilePicturesReady } from '@site/lib/board/figure-images.store';
import { TILE_SHEET } from '@site/lib/board/tile-atlas.core';

interface PictureOnBoardProps {
  readonly cut: AtlasCut;
  readonly plain: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function PictureOnBoard({ cut, plain }: PictureOnBoardProps) {
  const isPictured = useAreTilePicturesReady();
  return isPictured ? (
    <AtlasImage source={TILE_SHEET_SOURCE} sheet={TILE_SHEET} cut={cut} />
  ) : (
    plain
  );
}
