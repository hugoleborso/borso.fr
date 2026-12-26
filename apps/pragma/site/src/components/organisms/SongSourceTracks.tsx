/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SourceTrack } from '@domain/source-track.core';
import { isDeviceIos } from '../../lib/display-mode.adapter';
import { selectSongListenLinks } from '../../lib/listen-links.utils';
import { selectSourceTracksDuration } from '../../routes/catalog/song-page.core';
import { AlbumCover } from '../atoms/AlbumCover';
import { ListenRow } from '../molecules/ListenRow';
import { ListRow } from '../molecules/ListRow';
import { Sheet } from '../molecules/Sheet';
import { formatDuration } from '../molecules/song-duration.utils';

export interface SongSourceTracksProps {
  readonly tracks: readonly SourceTrack[];
  readonly durationSeconds: number | null;
}

const NONE: readonly never[] = [];

// @FollowsBlueprint organism-presentational
export function SongSourceTracks({ tracks, durationSeconds }: SongSourceTracksProps): JSX.Element {
  const { t } = useTranslation();
  const [listenedTrack, setListenedTrack] = useState<SourceTrack | null>(null);
  const title = t('catalog.sourceTracks.title');
  const shownDuration = selectSourceTracksDuration(durationSeconds, tracks);
  return (
    <section
      aria-label={title}
      className="flex max-h-fit min-h-19 grow basis-0 flex-col max-sm:short-screen:min-h-16"
    >
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h2 className="m-0 text-label tracking-wider uppercase text-ink-soft font-medium">
          {title}
        </h2>
        {shownDuration === null ? null : (
          <span className="shrink-0 font-mono text-meta font-medium text-ink tabular-nums">
            {formatDuration(shownDuration)}
          </span>
        )}
      </div>
      <ol
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the source tracks, the one list of a tab whose page does not scroll
        className="m-0 min-h-0 flex-1 list-none divide-y divide-rule overflow-y-auto p-0"
      >
        {tracks.map((track) => (
          <li key={track.deezerTrackId}>
            <ListRow
              isChevronShown={false}
              className="min-h-14 py-1.5 max-sm:short-screen:min-h-11 max-sm:short-screen:py-0"
              leading={<AlbumCover title={track.title} deezerAlbumId={track.deezerAlbumId} />}
              trailing={
                track.durationSeconds === null ? null : (
                  <span className="shrink-0 font-mono text-meta text-ink-soft tabular-nums">
                    {formatDuration(track.durationSeconds)}
                  </span>
                )
              }
              onClick={() => setListenedTrack(track)}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-display text-title leading-tight break-words">
                  {track.title}
                </span>
                <span className="text-meta break-words text-ink-soft">{track.artist}</span>
              </span>
            </ListRow>
          </li>
        ))}
      </ol>
      {listenedTrack === null ? null : (
        <Sheet
          title={t('catalog.listenTitle')}
          label={t('catalog.listenTitle')}
          onClose={() => setListenedTrack(null)}
        >
          <ListenRow
            links={selectSongListenLinks(
              { ...listenedTrack, links: NONE, sourceTracks: NONE },
              { isIos: isDeviceIos() },
            )}
          />
        </Sheet>
      )}
    </section>
  );
}
