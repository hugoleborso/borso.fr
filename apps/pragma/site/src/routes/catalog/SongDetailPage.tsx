/** @Feature songs */

import type { JSX } from 'react';
import { useMemo } from 'react';
import { sayWhenGone } from '../../lib/missing-record.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { NotFoundNotice } from '../../components/molecules/NotFoundNotice';
import { SongDetail } from '../../components/organisms/SongDetail';
import { useCompositions } from '../../lib/queries/compositions.queries';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSong } from '../../lib/queries/songs.queries';
import { selectCompositionOfSong } from '../compos/compositions-page.core';
import { buildSongLineupRows } from './song-lineup.core';
import { readSongPageTab, SONG_VIEW_TAB_PARAM, type SongPageTab } from './song-view-tab.core';
import { useTakeSelection } from './take-selection.hook';

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint route-detail-page
export function SongDetailPage(): JSX.Element {
  const { t } = useTranslation();
  const { songId } = useParams<{ songId: string }>();
  const songQuery = useSong(songId ?? '', songId !== undefined);
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();
  const compositionsQuery = useCompositions();
  const { selectedTakeId, selectTake } = useTakeSelection();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = readSongPageTab(searchParams.get(SONG_VIEW_TAB_PARAM), selectedTakeId !== null);
  const showTab = (next: SongPageTab): void => {
    setSearchParams(
      (current) => {
        const nextParams = new URLSearchParams(current);
        nextParams.set(SONG_VIEW_TAB_PARAM, next);
        return nextParams;
      },
      { replace: true },
    );
  };

  const song = songQuery.data?.song ?? null;
  const members = useMemo(() => membersQuery.data?.members ?? NO_ROWS, [membersQuery.data]);
  const instruments = useMemo(
    () => instrumentsQuery.data?.instruments ?? NO_ROWS,
    [instrumentsQuery.data],
  );

  const lineupRows = useMemo(
    () => buildSongLineupRows(song?.defaultLineup ?? {}, members, instruments),
    [song, members, instruments],
  );

  const linkingComposition = selectCompositionOfSong(
    // eslint-disable-next-line borso/no-default-on-unread-data -- the sketch link is drawn when found, no sentence says there is none
    compositionsQuery.data?.compositions ?? NO_ROWS,
    songId ?? '',
  );

  if (selectReadOutcome([songQuery]) === 'loading') {
    return (
      <p className="px-4 sm:px-9 py-4 sm:py-7 text-ink-soft italic text-meta">
        {t('common.loading')}
      </p>
    );
  }
  if (song === null) {
    return (
      <NotFoundNotice
        message={sayWhenGone(songQuery.error, t('catalog.songNotFound'))}
        error={songQuery.error}
        backTo="/catalog"
        backLabel={t('catalog.backToCatalog')}
      />
    );
  }

  return (
    <SongDetail
      song={song}
      members={members}
      instruments={instruments}
      lineupRows={lineupRows}
      isLineupRead={membersQuery.data !== undefined && instrumentsQuery.data !== undefined}
      selectedTakeId={selectedTakeId}
      onSelectTake={selectTake}
      tab={tab}
      onTabChange={showTab}
      compositionId={linkingComposition?.id ?? null}
    />
  );
}
