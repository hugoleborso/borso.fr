/** @Feature songs */

import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SourceTrack } from '@domain/source-track.core';
import { isDeviceIos } from '../../lib/display-mode.adapter';
import { selectSongListenLinks } from '../../lib/listen-links.utils';
import { selectSourceTracksDuration } from '../../routes/catalog/song-page.core';
import { AlbumCover } from '../atoms/AlbumCover';
import { TrackName } from '../atoms/TrackName';
import { ListenRow } from '../molecules/ListenRow';
import { ListRow } from '../molecules/ListRow';
import { Sheet } from '../molecules/Sheet';
import { formatDuration } from '../molecules/song-duration.utils';

export interface SongSourceTracksProps {
  readonly tracks: readonly SourceTrack[];
  readonly durationSeconds: number | null;
}

const NONE: readonly never[] = [];
const COVER_CLASS = 'my-0.5 self-start';
const ROW_RULE_CLASS =
  'relative not-first:before:absolute not-first:before:inset-x-1.5 not-first:before:-top-px not-first:before:h-px not-first:before:bg-rule';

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
          <span className="shrink-0 font-mono text-meta low-phone:leading-tight font-medium text-ink tabular-nums">
            {formatDuration(shownDuration)}
          </span>
        )}
      </div>
      <ol
        // eslint-disable-next-line borso/no-vertical-scroll-container -- the source tracks, the one list of a tab whose page does not scroll
        className="-mx-1.5 my-0 min-h-0 flex-1 list-none divide-y divide-transparent overflow-y-auto p-0"
      >
        {tracks.map((track) => (
          <li key={track.deezerTrackId} className={ROW_RULE_CLASS}>
            <ListRow
              isChevronShown={false}
              className="min-h-14 px-1.5 py-1.5 max-sm:short-screen:min-h-11 max-sm:short-screen:py-0"
              leading={
                <AlbumCover
                  title={track.title}
                  deezerAlbumId={track.deezerAlbumId}
                  className={COVER_CLASS}
                />
              }
              trailing={
                track.durationSeconds === null ? null : (
                  <span className="flex h-11 shrink-0 items-center self-start font-mono text-meta text-ink-soft tabular-nums">
                    {formatDuration(track.durationSeconds)}
                  </span>
                )
              }
              onClick={() => setListenedTrack(track)}
            >
              <TrackName title={track.title} artist={track.artist} />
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
