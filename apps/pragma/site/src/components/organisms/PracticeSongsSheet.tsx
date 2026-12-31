/** @Feature sessions */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { findKnown, indexRows, listStillThere } from '../../lib/found-row.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { useSessionsList } from '../../lib/queries/sessions.queries';
import { useSongsList } from '../../lib/queries/songs.queries';
import { followSaving } from '../../lib/saving-follow-up.setup';
import { formatSessionDate } from '../../lib/formatters.utils';
import { buildSetlistIndexRows } from '../../lib/setlist-index.core';
import { selectSetlistDisplayName } from '@domain/setlist-name.core';
import { useSavePracticeSongs } from '../../lib/queries/practice-songs.queries';
import { type SetlistSummary, useSetlistsList } from '../../lib/queries/setlists.queries';
import {
  listPickableConcerts,
  listPickableSetlists,
  listPickableSongIds,
  type PooledSetlist,
  planPracticeSongsSave,
  NO_TICKS,
  poolPickedSongIds,
  type PracticeTicks,
  selectTickedSongIds,
  toggleTick,
  togglePickedId,
} from '../../routes/sessions/practice-songs.core';
import { isSubmitDisabled } from '../../lib/form-submit.utils';
import { Button } from '../atoms/Button';
import { Icon, type IconName } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { CheckableRow } from '../molecules/CheckableRow';
import { SectionTabs } from '../molecules/SectionTabs';
import { Sheet } from '../molecules/Sheet';
import type { PracticeListedSong } from './PracticeSongList';
import type { PracticeSongs } from './practice-songs.hook';
import { useNewRecordId } from '../molecules/new-record-id.hook';
import { SongCover } from '../molecules/SongCover';

export interface PracticeSongsConcert {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
  readonly venue: string | null;
}

export interface PracticeSongsSheetProps {
  readonly practice: { readonly id: string; readonly preparedConcertId?: string | null };
  readonly setlistName: string;
  readonly practiceSetlists: readonly PooledSetlist[];
  readonly practiceSongs: PracticeSongs<PracticeListedSong>;
  readonly onClose: () => void;
}

type PracticeSongsStep = 'sources' | 'songs';

type SourceTab = 'concerts' | 'setlists';

interface SourceTabView {
  readonly label: string;
  readonly icon: IconName;
  readonly pickedCount: number;
  readonly search: string;
  readonly empty: string;
  readonly rows: readonly JSX.Element[];
}

const SOURCE_TABS: readonly SourceTab[] = ['concerts', 'setlists'];

function labelWithPickedCount(label: string, pickedCount: number): string {
  return pickedCount === 0 ? label : `${label} (${pickedCount})`;
}

const NO_ROWS: readonly never[] = [];

// @FollowsBlueprint organism-query-owning
export function PracticeSongsSheet(props: PracticeSongsSheetProps): JSX.Element {
  const { t, i18n } = useTranslation();
  const setlistsQuery = useSetlistsList();
  const songsQuery = useSongsList();
  const sessionsQuery = useSessionsList();
  const saveSongs = useSavePracticeSongs();
  const { id } = useNewRecordId();
  const isSaving = useIsSending(saveSongs.sends, { id, practiceId: props.practice.id });
  const [step, setStep] = useState<PracticeSongsStep>('sources');
  const [query, setQuery] = useState('');
  const { songIds: practiceSongIds, songsById, entriesBySetlistId } = props.practiceSongs;
  const preparedConcertId = props.practice.preparedConcertId ?? null;
  const [chosenConcertIds, setChosenConcertIds] = useState<readonly string[]>(
    preparedConcertId === null ? NO_ROWS : [preparedConcertId],
  );
  const [sourceTab, setSourceTab] = useState<SourceTab>('concerts');
  const [chosenSetlistIds, setChosenSetlistIds] = useState<readonly string[]>(NO_ROWS);
  const [setlistIdsSeen] = useState(() => props.practiceSetlists.map((setlist) => setlist.id));
  const [ticks, setTicks] = useState<PracticeTicks>(NO_TICKS);
  const tickedSongIds = selectTickedSongIds(practiceSongIds, ticks);
  const pickedConcertIds = listStillThere(
    indexRows(sessionsQuery.data?.sessions),
    chosenConcertIds,
  );
  const pickedSetlistIds = listStillThere(
    indexRows(setlistsQuery.data?.setlists),
    chosenSetlistIds,
  );

  const dateOf = (concert: PracticeSongsConcert): string =>
    formatSessionDate(concert.date, i18n.language);
  const sessions = sessionsQuery.data?.sessions ?? NO_ROWS;
  const concerts = listPickableConcerts(
    sessions,
    query,
    (concert) => `${concert.venue ?? ''} ${dateOf(concert)}`,
  );
  const allSetlists = setlistsQuery.data?.setlists ?? NO_ROWS;
  const labelOfSetlist = (setlist: SetlistSummary): string =>
    selectSetlistDisplayName(setlist.name, t('setlist.untitled'));
  const setlistOrder = buildSetlistIndexRows(allSetlists, sessions).map((row) => row.id);
  const setlists = listPickableSetlists(
    allSetlists,
    setlistOrder,
    props.practice.id,
    query,
    labelOfSetlist,
  );
  const pooledSongIds = poolPickedSongIds(
    { concertIds: pickedConcertIds, setlistIds: pickedSetlistIds },
    allSetlists,
  );
  const songIds = listPickableSongIds(pooledSongIds, practiceSongIds).filter(
    (songId) => findKnown(songsById, songId) !== undefined,
  );
  const sourcesOutcome = selectReadOutcome([setlistsQuery, sessionsQuery]);
  const songsOutcome = selectReadOutcome([setlistsQuery, sessionsQuery, songsQuery]);
  const title = t(
    step === 'sources'
      ? 'sessions.practiceSongs.sourcesTitle'
      : 'sessions.practiceSongs.songsTitle',
  );

  const save = (): void => {
    followSaving(
      saveSongs.mutateAsync({
        id,
        practiceId: props.practice.id,
        setlistName: props.setlistName,
        plan: planPracticeSongsSave({
          practiceId: props.practice.id,
          practiceSetlists: props.practiceSetlists,
          setlistIdsSeen,
          entriesBySetlistId,
          songsById,
          tickedSongIds,
        }),
      }),
      { onSaved: props.onClose, onError: () => undefined },
    );
  };

  const sourceTabs = {
    concerts: {
      label: t('sessions.practiceSongs.concerts'),
      icon: 'audience',
      pickedCount: pickedConcertIds.length,
      search: t('sessions.practiceSongs.searchConcerts'),
      empty: t('sessions.practiceSongs.noConcert'),
      rows: concerts.map((concert) => (
        <li key={concert.id}>
          <CheckableRow
            title={concert.venue ?? dateOf(concert)}
            detail={dateOf(concert)}
            leading={<Icon name="audience" className="shrink-0 text-accent" />}
            isChecked={pickedConcertIds.includes(concert.id)}
            isDisabled={false}
            onToggle={() => setChosenConcertIds((picked) => togglePickedId(picked, concert.id))}
          />
        </li>
      )),
    },
    setlists: {
      label: t('sessions.practiceSongs.setlists'),
      icon: 'setlist',
      pickedCount: pickedSetlistIds.length,
      search: t('sessions.practiceSongs.searchSetlists'),
      empty: t('sessions.practiceSongs.noSetlist'),
      rows: setlists.map((setlist) => (
        <li key={setlist.id}>
          <CheckableRow
            title={labelOfSetlist(setlist)}
            detail={t('setlist.songCount', { count: setlist.songCount })}
            leading={<Icon name="setlist" className="shrink-0 text-accent" />}
            isChecked={pickedSetlistIds.includes(setlist.id)}
            isDisabled={false}
            onToggle={() => setChosenSetlistIds((picked) => togglePickedId(picked, setlist.id))}
          />
        </li>
      )),
    },
  } as const satisfies Readonly<Record<SourceTab, SourceTabView>>;
  const shownSource = sourceTabs[sourceTab];

  const sourcesStep = {
    subheader: (
      <div className="flex flex-col gap-2">
        <SectionTabs
          label={title}
          tabs={SOURCE_TABS.map((tab) => ({
            value: tab,
            icon: sourceTabs[tab].icon,
            label: labelWithPickedCount(sourceTabs[tab].label, sourceTabs[tab].pickedCount),
          }))}
          value={sourceTab}
          onChange={(tab) => {
            setSourceTab(tab);
            setQuery('');
          }}
        />
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-soft">
            <Icon name="search" />
          </span>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={shownSource.search}
            aria-label={shownSource.search}
            className="pl-9"
          />
        </div>
      </div>
    ),
    footer: (
      <Button variant="primary" icon="chevR" size="lg" onClick={() => setStep('songs')}>
        {t('sessions.practiceSongs.next')}
      </Button>
    ),
    body: (
      <ul aria-label={shownSource.label} className="m-0 flex list-none flex-col p-0">
        {shownSource.rows}
        {shownSource.rows.length === 0 ? (
          <li className="px-1 py-4 text-meta text-ink-soft">
            <ReadStatus outcome={sourcesOutcome}>{shownSource.empty}</ReadStatus>
          </li>
        ) : null}
      </ul>
    ),
  };

  const songsStep = {
    subheader: undefined,
    footer: (
      <>
        <Button variant="secondary" icon="chevL" onClick={() => setStep('sources')}>
          {t('sessions.practiceSongs.back')}
        </Button>
        <Button
          variant="primary"
          icon="check"
          size="lg"
          disabled={isSubmitDisabled(songsOutcome === 'read', isSaving)}
          onClick={save}
        >
          {t('sessions.practiceSongs.save')}
        </Button>
      </>
    ),
    body: (
      <ul aria-label={title} className="m-0 flex list-none flex-col p-0">
        {songIds.map((songId) => {
          const song = findKnown(songsById, songId);
          return song === undefined ? null : (
            <li key={songId}>
              <CheckableRow
                title={song.title}
                detail={song.artist}
                leading={
                  <SongCover
                    title={song.title}
                    deezerAlbumId={song.deezerAlbumId}
                    sourceTracks={song.sourceTracks}
                    size="sm"
                  />
                }
                isChecked={tickedSongIds.includes(songId)}
                // eslint-disable-next-line borso/row-waits-for-itself -- the ticks are the fields of one form, and the whole form is leaving
                isDisabled={isSaving}
                onToggle={() => setTicks((current) => toggleTick(practiceSongIds, current, songId))}
              />
            </li>
          );
        })}
        {songIds.length === 0 ? (
          <li className="px-1 py-4 text-meta text-ink-soft">
            <ReadStatus outcome={songsOutcome}>{t('sessions.practiceSongs.noSong')}</ReadStatus>
          </li>
        ) : null}
      </ul>
    ),
  };
  const shown = step === 'sources' ? sourcesStep : songsStep;

  return (
    <Sheet
      size="full"
      title={title}
      label={title}
      onClose={props.onClose}
      subheader={shown.subheader}
      footer={shown.footer}
    >
      {shown.body}
    </Sheet>
  );
}
