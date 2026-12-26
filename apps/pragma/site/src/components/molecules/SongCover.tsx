/** @Feature songs */

import type { JSX } from 'react';
import { type CoverShape, type CoverTile, projectCoverTiles } from '@domain/source-track.core';
import { AlbumCover, type AlbumCoverProps } from '../atoms/AlbumCover';
import { albumCoverVariants } from '../atoms/album-cover.variants';
import { composeClassName } from '../atoms/class-name.utils';

export interface SongCoverProps extends Omit<AlbumCoverProps, 'size'> {
  readonly sourceTracks: readonly CoverTile[];
  readonly size: 'sm' | 'sheet' | 'lg';
}

const MOSAIC_CLASS =
  'grid grid-cols-2 items-stretch justify-stretch overflow-hidden bg-raised tracking-normal';

const ROWS_CLASS_BY_SHAPE: Readonly<Record<Exclude<CoverShape, 'one'>, string>> = {
  halves: 'grid-rows-1',
  'tall-and-quarters': 'grid-rows-2 [&>:first-child]:row-span-2',
  grid: 'grid-rows-2',
};

const GAP_CLASS_BY_SIZE: Readonly<Record<SongCoverProps['size'], string>> = {
  sm: 'gap-px',
  sheet: 'gap-0.5',
  lg: 'gap-0.5',
};

// @FollowsBlueprint molecule-presentational
export function SongCover({
  title,
  deezerAlbumId,
  sourceTracks,
  size,
  className,
}: SongCoverProps): JSX.Element {
  const { shape, tiles, hiddenCount } = projectCoverTiles(sourceTracks);
  const isSingle = shape === 'one';

  if (isSingle) {
    const [shown = { title, deezerAlbumId }] = tiles;
    return (
      <AlbumCover
        title={shown.title}
        deezerAlbumId={shown.deezerAlbumId}
        size={size}
        className={className}
      />
    );
  }

  const firstHidden = sourceTracks[tiles.length];
  return (
    <span
      aria-hidden="true"
      data-cover-shape={shape}
      className={composeClassName(
        albumCoverVariants({ size }),
        MOSAIC_CLASS,
        ROWS_CLASS_BY_SHAPE[shape],
        GAP_CLASS_BY_SIZE[size],
        className,
      )}
    >
      {tiles.map((tile) => (
        <AlbumCover
          key={tile.deezerTrackId}
          title={tile.title}
          deezerAlbumId={tile.deezerAlbumId}
          size="tile"
        />
      ))}
      {firstHidden === undefined ? null : (
        <span className="relative min-h-0">
          <AlbumCover
            key={firstHidden.deezerTrackId}
            title={firstHidden.title}
            deezerAlbumId={firstHidden.deezerAlbumId}
            size="tile"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-on-color-dark/70 text-on-color-light">
            {`+${String(hiddenCount)}`}
          </span>
        </span>
      )}
    </span>
  );
}
