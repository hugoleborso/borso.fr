/** @Feature sessions */

import { type JSX, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { composeClassName } from '../atoms/class-name.utils';
import { isExtremeName } from '../../lib/title-size.utils';
import { indexRows } from '../../lib/found-row.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import { useSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { buildSetlistPreview } from '../../routes/sessions/session-page.core';
import { LineupSlots } from '../molecules/LineupSlots';
import { buildLineupColumn } from '../molecules/lineup-slots.core';
import { Menu, type MenuItem } from '../molecules/Menu';
import { describeTotalDuration } from '../molecules/song-duration.utils';
import { joinSummaryItems } from '../molecules/summary-line.utils';
import { SongCover } from '../molecules/SongCover';

export interface SessionSetlistPreviewProps {
  readonly setlistId: string;
  readonly setlistName: string;
  readonly menuItems: readonly MenuItem[];
}

const LOW_PHONE_CUT_CLASS = 'low-phone:line-clamp-1';
const NO_ROWS: readonly never[] = [];
const TOTAL_DURATION_KEY = {
  minutes: 'home.totalMinutes',
  hoursMinutes: 'home.totalHoursMinutes',
} as const;

// @FollowsBlueprint organism-query-owning
export function SessionSetlistPreview({
  setlistId,
  setlistName,
  menuItems,
}: SessionSetlistPreviewProps): JSX.Element {
  const { t } = useTranslation();
  const entriesQuery = useSetlistEntries(setlistId);
  const songsQuery = useSongsList();
  const membersQuery = useMembersList();
  const instrumentsQuery = useInstrumentsList();

  const outcome = selectReadOutcome([entriesQuery, songsQuery]);
  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);
  const preview = useMemo(
    () => buildSetlistPreview(entriesQuery.data?.entries ?? NO_ROWS, songsById),
    [entriesQuery.data, songsById],
  );
  // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
  const members = membersQuery.data?.members ?? NO_ROWS;
  // eslint-disable-next-line borso/no-default-on-unread-data -- a lineup draws the members and instruments it knows, and its no-lineup sentence reads the lineup
  const instruments = instrumentsQuery.data?.instruments ?? NO_ROWS;
  const total = preview.totalSeconds === null ? null : describeTotalDuration(preview.totalSeconds);
  const shownRows = outcome === 'read' ? preview.rows : NO_ROWS;
  const summary = joinSummaryItems([
    t('setlist.songCount', { count: preview.songCount }),
    total === null
      ? null
      : t(TOTAL_DURATION_KEY[total.kind], { hours: total.hours, minutes: total.minutes }),
  ]);

  return (
    <section className="flex flex-col rounded-md bg-leaf shadow-leaf" aria-label={setlistName}>
      <div className="flex items-center gap-1 pl-4">
        <Link
          to={`/setlists/${setlistId}`}
          className="flex min-h-11 min-w-0 flex-1 flex-col justify-center py-2 text-ink no-underline"
        >
          <span
            title={setlistName}
            className={composeClassName(
              'line-clamp-2 break-words font-display text-title',
              isExtremeName(setlistName) && LOW_PHONE_CUT_CLASS,
            )}
          >
            {setlistName}
          </span>
          <ReadStatus outcome={outcome}>
            <span className="text-meta text-ink-soft">{summary}</span>
          </ReadStatus>
        </Link>
        <Menu label={t('sessions.setlistActions', { name: setlistName })} items={menuItems} />
      </div>
      {shownRows.length === 0 ? null : (
        <ul className="m-0 flex list-none flex-col divide-y divide-rule border-t border-rule p-0">
          {shownRows.map((row) => (
            <li key={row.entryId} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <SongCover
                title={row.title}
                deezerAlbumId={row.deezerAlbumId}
                sourceTracks={row.sourceTracks}
                size="sm"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span
                  title={row.title}
                  className={composeClassName(
                    'line-clamp-2 break-words font-display text-body text-ink',
                    isExtremeName(row.title) && LOW_PHONE_CUT_CLASS,
                  )}
                >
                  {row.title}
                </span>
                <LineupSlots
                  column={buildLineupColumn({ instruments, lineup: row.lineup, members })}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
