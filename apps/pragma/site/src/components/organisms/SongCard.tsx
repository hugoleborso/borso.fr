/** @Feature songs */

import type { CoverTile } from '@domain/source-track.core';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { RecordName } from '../atoms/RecordName';
import type { ChartKindTag } from '../../routes/catalog/chart-kind.utils';
import { ChartKindIcon } from '../molecules/ChartKindIcon';
import { HeldInstrumentGlyphs, type HeldInstrumentGlyph } from '../molecules/HeldInstrumentGlyphs';
import type { SongStatus } from '@domain/song-status.core';
import { StatusChip } from '../molecules/StatusChip';
import { SongCover } from '../molecules/SongCover';

export interface SongCardProps {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly instruments: readonly HeldInstrumentGlyph[];
  readonly deezerAlbumId: string | null;
  readonly sourceTracks: readonly CoverTile[];
  readonly status: SongStatus;
  readonly chartKind: ChartKindTag;
}

/**
 * @Blueprint organism-presentational
 * @BlueprintName Presentational Organism
 * @BlueprintUsage Use for a screen region that composes molecules and atoms, fetches nothing, and holds at most local view state, such as whether its sheet is open. One pure function above it returns the finished view, and it only draws that.
 * @BlueprintDescription Takes every value it draws as a prop, composes molecules and atoms only, and leaves every derived string, here the line under the title, to the route's covered core instead of computing it inline. Holding no server state and no query is what lets the route above it decide when the card re-renders.
 */
export function SongCard({
  id,
  title,
  detail,
  instruments,
  deezerAlbumId,
  sourceTracks,
  status,
  chartKind,
}: SongCardProps): JSX.Element {
  return (
    <Link
      to={`/catalog/${id}`}
      className="flex h-full min-h-14 items-center gap-3 border-b border-rule py-1.5 text-ink no-underline hover:bg-hover lg:rounded-md lg:border lg:bg-leaf lg:px-3 lg:py-2.5 lg:hover:border-rule-strong"
    >
      <SongCover
        title={title}
        deezerAlbumId={deezerAlbumId}
        sourceTracks={sourceTracks}
        size="sm"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <RecordName name={title} className="font-display text-title leading-tight" />
        <span className="flex min-w-0 items-center gap-2 text-meta text-ink-soft">
          {instruments.length > 0 ? (
            <HeldInstrumentGlyphs instruments={instruments} size="sm" />
          ) : null}
          <RecordName name={detail} />
        </span>
      </span>
      {chartKind === null ? null : <ChartKindIcon kind={chartKind} />}
      <StatusChip status={status} />
      <Icon name="chevR" size="sm" className="shrink-0 text-ink-faint" />
    </Link>
  );
}
