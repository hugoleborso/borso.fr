/** @Feature setlists */

import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import type { CoverTile } from '@domain/source-track.core';
import { indexRows, listStillThere } from '../../lib/found-row.utils';
import { dropFailure } from '../../lib/failure-notice.store';
import { type JSX, type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { followSaving, whenAnsweredOrKept } from '../../lib/saving-follow-up.setup';
import { useAddSongsDraft } from '../../lib/add-songs-draft.store';
import { useSettledValue } from '@borso/shared/settled-value/settled-value.hook';
import { useIsOnline } from '../../lib/online-status.hook';
import { useAddSetlistEntries } from '../../lib/queries/setlist-entries.queries';
import { selectTakenTrack } from '../../lib/queries/song-save-refusal.core';
import {
  type ExternalSongHit,
  useCreateSong,
  useSongSearch,
} from '../../lib/queries/songs.queries';
import { reportSetlistBatchAddFailed } from '../../observability/error-reporting.adapter';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { Button } from '../atoms/Button';
import { RecordName } from '../atoms/RecordName';
import { AddSongsRowList } from './AddSongsRowList';
import { AddSongsSearchBar } from './AddSongsSearchBar';
import { SectionTabs } from '../molecules/SectionTabs';
import { SongSearchHits } from '../molecules/SongSearchHits';
import { Sheet } from '../molecules/Sheet';
import { FailureSentence } from '../molecules/FailureSentence';
import type { SongStatus } from '@domain/song-status.core';
import {
  type AddSongsFilter,
  addPick,
  DEFAULT_ADD_SONGS_FILTER,
  describeSongPicker,
  isPickerSearchingService,
  type PickerSource,
  togglePick,
} from './add-songs.core';
import { describeServiceSearch, selectServiceQuery } from './music-service-search.core';
import { SetlistSourcesPanel } from './SetlistSourcesPanel';
import { useIdentifyCreation } from '../../lib/queries/creation-id.queries';
import { useNewRecordId } from '../molecules/new-record-id.hook';

export interface PickerSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
  readonly status: SongStatus;
  readonly deezerAlbumId: string | null;
  readonly sourceTracks: readonly CoverTile[];
}

export interface SetlistSongPickerProps {
  readonly open: boolean;
  readonly setlistId: string;
  readonly setlistName: string;
  readonly songs: readonly PickerSong[];
  readonly areSongsRead: boolean;
  readonly setlistSongIds: readonly string[];
  readonly onClose: () => void;
  readonly onAdded?: () => void;
}

interface PickerSourceView {
  readonly subheader: ReactNode;
  readonly body: ReactNode;
}

const NO_PICKED_SETLIST: readonly string[] = [];

const NEW_SONG_STATUS: SongStatus = 'idea';
const SEARCH_DEBOUNCE_MS = 400;

// @FollowsBlueprint organism-query-owning
export function SetlistSongPicker(props: SetlistSongPickerProps): JSX.Element | null {
  if (!props.open) return null;
  return <SetlistSongPickerContent {...props} />;
}

function SetlistSongPickerContent({
  setlistId,
  setlistName,
  songs,
  areSongsRead,
  setlistSongIds,
  onClose,
  onAdded = onClose,
}: SetlistSongPickerProps): JSX.Element {
  const { t } = useTranslation();
  const isOnline = useIsOnline();
  const draft = useAddSongsDraft(setlistId);
  const [query, setQuery] = useState('');
  const { settledValue: searchedTitle, settleLater } = useSettledValue('', SEARCH_DEBOUNCE_MS);
  const [filter, setFilter] = useState<AddSongsFilter>(DEFAULT_ADD_SONGS_FILTER);
  const [source, setSource] = useState<PickerSource>('catalogue');
  const [pickedSetlistIds, setPickedSetlistIds] = useState<readonly string[]>(NO_PICKED_SETLIST);
  const songsById = useMemo(() => indexRows(songs), [songs]);
  const createSong = useCreateSong();
  const [songsBeingCreated, setSongsBeingCreated] = useState<readonly string[]>([]);
  const addEntries = useAddSetlistEntries();
  const identifyCreation = useIdentifyCreation();
  const batch = useNewRecordId();
  const isAddingEntries = useIsSending(addEntries.sends, { id: batch.id, setlistId });

  const isSearchingService = isPickerSearchingService(source, songs, query);
  const search = useSongSearch(selectServiceQuery(isSearchingService, isOnline, searchedTitle));
  const { hits } = describeServiceSearch({
    isSearching: isSearchingService,
    isOnline,
    hits: search.data?.hits,
  });
  const pickedSongIds = listStillThere(areSongsRead ? songsById : undefined, draft.pickedSongIds);
  const pickCount = pickedSongIds.length;
  const { rows, emptyMessageKey, hasPicks, isAddingPicks, isAddDisabled, isServiceUnavailable } =
    describeSongPicker({
      songs,
      areSongsRead,
      setlistSongIds,
      pickedSongIds,
      query,
      filter,
      isSearchingService,
      searchError: search.error,
      songsBeingCreated,
      isAddingEntries,
    });

  const changeQuery = (nextQuery: string): void => {
    setQuery(nextQuery);
    settleLater(nextQuery.trim());
  };

  const checkCreatedSong = async (
    fields: Omit<Parameters<typeof createSong.mutateAsync>[0], 'id'>,
  ) => {
    const song = identifyCreation(fields);
    const createdSong = fields.deezerTrackId ?? fields.title;
    setSongsBeingCreated((current) => [...current, createdSong]);
    try {
      await whenAnsweredOrKept(createSong.mutateAsync(song));
      draft.revise((picked) => addPick(picked, song.id));
    } catch (error) {
      const takenTrack = selectTakenTrack(error);
      if (takenTrack === null) return;
      dropFailure(error);
      draft.revise((picked) => addPick(picked, takenTrack.songId));
    } finally {
      setSongsBeingCreated((current) => current.filter((other) => other !== createdSong));
    }
  };

  const pickHit = (hit: ExternalSongHit): void => {
    void checkCreatedSong({
      title: hit.title,
      artist: hit.artist,
      status: NEW_SONG_STATUS,
      album: hit.album,
      deezerTrackId: hit.deezerTrackId,
      deezerAlbumId: hit.deezerAlbumId,
      durationSeconds: hit.durationSeconds,
      isrcs: [...hit.isrcs],
    });
  };

  const addPickedSongs = (): void => {
    followSaving(
      addEntries.mutateAsync({
        id: batch.id,
        setlistId,
        songIds: pickedSongIds,
      }),
      {
        onSavedAnywhere: () => {
          recordProductEvent('setlist_songs_added', { count: pickCount });
          draft.discard();
          batch.renew();
        },
        onSaved: onAdded,
        onError: () => reportSetlistBatchAddFailed(setlistId),
      },
    );
  };

  const sourceViews = {
    catalogue: {
      subheader: (
        <AddSongsSearchBar
          query={query}
          filter={filter}
          onQueryChange={changeQuery}
          onFilterChange={setFilter}
        />
      ),
      body: (
        <>
          <AddSongsRowList
            rows={rows}
            emptyMessageKey={emptyMessageKey}
            isDisabled={isAddingPicks}
            onToggle={(songId) => {
              draft.revise((picked) => togglePick(picked, songId));
              changeQuery('');
            }}
          />
          {isSearchingService ? (
            <SongSearchHits
              typedTitle={query.trim()}
              hits={hits}
              isDisabled={isAddingPicks}
              songsBeingCreated={songsBeingCreated}
              isCutOff={!isOnline}
              onCreateIdea={() =>
                void checkCreatedSong({ title: query.trim(), status: NEW_SONG_STATUS })
              }
              onPickHit={pickHit}
            />
          ) : null}
        </>
      ),
    },
    setlists: {
      subheader: null,
      body: (
        <SetlistSourcesPanel
          setlistId={setlistId}
          setlistSongIds={setlistSongIds}
          songsById={songsById}
          pickedSetlistIds={pickedSetlistIds}
          pickedSongIds={pickedSongIds}
          isDisabled={isAddingPicks}
          onToggleSetlist={(next) => {
            setPickedSetlistIds(next.pickedSetlistIds);
            draft.revise(() => next.pickedSongIds);
          }}
          onToggleSong={(songId) => draft.revise((picked) => togglePick(picked, songId))}
        />
      ),
    },
  } as const satisfies Readonly<Record<PickerSource, PickerSourceView>>;
  const shownSource = sourceViews[source];

  return (
    <Sheet
      size="full"
      title={
        <RecordName
          name={t('setlist.addSongsTitle', { name: setlistName })}
          namesInSentence={[setlistName]}
        />
      }
      label={t('setlist.addSongsTitle', { name: setlistName })}
      onClose={onClose}
      subheader={
        <div data-scrolls-when-cramped className="flex flex-col gap-2">
          <SectionTabs
            label={t('setlist.addSongsSourceLabel')}
            tabs={[
              { value: 'catalogue', label: t('setlist.addSongsFromCatalogue'), icon: 'song' },
              { value: 'setlists', label: t('setlist.addSongsFromSetlists'), icon: 'setlist' },
            ]}
            value={source}
            onChange={setSource}
          />
          {shownSource.subheader}
        </div>
      }
      footer={
        <Button
          variant="primary"
          icon="plus"
          size="lg"
          disabled={isAddDisabled}
          onClick={addPickedSongs}
        >
          {hasPicks ? t('setlist.addSongsConfirm', { count: pickCount }) : t('setlist.addSongs')}
        </Button>
      }
    >
      {isServiceUnavailable ? (
        <FailureSentence error={search.error} className="mb-2 rounded-md bg-danger-soft px-3 py-2">
          {t('setlist.addSongsServiceUnavailable')}
        </FailureSentence>
      ) : null}
      {shownSource.body}
    </Sheet>
  );
}
