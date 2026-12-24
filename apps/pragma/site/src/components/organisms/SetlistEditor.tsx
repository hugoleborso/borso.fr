/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import {
  type SetlistEntryPatch,
  useSetlistEntries,
  useUpdateSetlistEntry,
} from '../../lib/queries/setlist-entries.queries';
import { useSongsList, useUpdateSong } from '../../lib/queries/songs.queries';
import { useTransitionCommentsList } from '../../lib/queries/transitions.queries';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { UndoSnackbar } from '../molecules/UndoSnackbar';
import { indexLineupChangesTonight } from './entry-lineup-change.core';
import { buildLineupGrid } from './lineup-grid.core';
import { RecordingSheetDialogs } from './RecordingSheet';
import { useRecordingSheet } from './recording-sheet.hook';
import { SetlistEntriesList } from './SetlistEntriesList';
import { type EntrySheetFocus, SetlistEntrySheet } from './SetlistEntrySheet';
import { SetlistViewContent, type SetlistViewName } from './SetlistViewContent';
import { SetlistSongPicker } from './SetlistSongPicker';
import { useSetlistBreakActions } from './setlist-breaks.hook';
import { indexById, toEntrySheetSong } from './setlist-editor.utils';
import { describeHeldInstrumentsByEntryId, filterEntriesForMember } from './setlist-filter.core';
import { type SetlistRemovalFailureKey, useSetlistRemoval } from './setlist-removal.hook';
import { TransitionCommentModal } from './TransitionCommentModal';
import { buildTransitionViews, indexTransitionComments } from './transition-view.core';
import { recordProductEvent } from '../../observability/product-event.adapter';

export type SetlistEditorView = SetlistViewName;

interface SetlistEditorProps {
  readonly setlistId: string;
  readonly setlistName: string;
  readonly view: SetlistEditorView;
  readonly memberId: string | null;
  readonly onSelectMember: (memberId: string) => void;
}

interface TransitionPair {
  readonly songAId: string;
  readonly songBId: string;
}

interface OpenEntry {
  readonly entryId: string;
  readonly focus: EntrySheetFocus;
}

const NO_ROWS: readonly never[] = [];

type SetlistFailureKey =
  | SetlistRemovalFailureKey
  | 'setlist.failure.load'
  | 'setlist.failure.update'
  | 'setlist.failure.songDefaults'
  | 'setlist.failure.break';

// @FollowsBlueprint organism-query-owning
export function SetlistEditor({
  setlistId,
  setlistName,
  view,
  memberId,
  onSelectMember,
}: SetlistEditorProps): JSX.Element {
  const { t } = useTranslation();
  const entriesQuery = useSetlistEntries(setlistId);
  const songsQuery = useSongsList();
  const instrumentsQuery = useInstrumentsList();
  const membersQuery = useMembersList();
  const commentsQuery = useTransitionCommentsList();
  const updateEntry = useUpdateSetlistEntry();
  const updateSong = useUpdateSong();
  const recording = useRecordingSheet();
  const signedInMember = useSignedInMember();

  const [transitionEditing, setTransitionEditing] = useState<TransitionPair | null>(null);
  const [failureKey, setFailureKey] = useState<SetlistFailureKey | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [openEntry, setOpenEntry] = useState<OpenEntry | null>(null);

  const setlistEntries = useMemo(() => entriesQuery.data?.entries ?? NO_ROWS, [entriesQuery.data]);
  const songs = useMemo(() => songsQuery.data?.songs ?? NO_ROWS, [songsQuery.data]);
  const instruments = useMemo(
    () => instrumentsQuery.data?.instruments ?? NO_ROWS,
    [instrumentsQuery.data],
  );
  const members = useMemo(() => membersQuery.data?.members ?? NO_ROWS, [membersQuery.data]);

  const songsById = useMemo(() => indexById(songs), [songs]);
  const membersById = useMemo(() => indexById(members), [members]);
  const lineupMembers = useMemo(
    () => members.map((member) => ({ id: member.id, name: member.firstName, color: member.color })),
    [members],
  );
  const knownMemberIds = useMemo(() => new Set(members.map((member) => member.id)), [members]);
  const transitionViews = useMemo(
    () =>
      buildTransitionViews({
        entries: setlistEntries,
        songsById,
        instruments,
        membersById,
        instrumentsById: indexById(instruments),
      }),
    [setlistEntries, songsById, instruments, membersById],
  );

  const transitionNotesByPair = useMemo(
    () => indexTransitionComments(commentsQuery.data?.comments ?? NO_ROWS),
    [commentsQuery.data],
  );

  const shownMemberId = view === 'my-part' ? memberId : null;
  const filtered = useMemo(
    () => filterEntriesForMember(setlistEntries, songsById, shownMemberId),
    [setlistEntries, songsById, shownMemberId],
  );
  const heldInstrumentsByEntryId = useMemo(
    () => describeHeldInstrumentsByEntryId(filtered.instrumentIdsByEntryId, instruments),
    [filtered, instruments],
  );
  const lineupChangesByEntryId = useMemo(
    () => indexLineupChangesTonight({ entries: setlistEntries, songsById, members, instruments }),
    [setlistEntries, songsById, members, instruments],
  );
  const lineupGrid = useMemo(
    () => buildLineupGrid({ entries: setlistEntries, songsById, members, instruments }),
    [setlistEntries, songsById, members, instruments],
  );

  const failWith = (key: SetlistFailureKey) => (): void => setFailureKey(key);
  const breakActions = useSetlistBreakActions(setlistId, failWith('setlist.failure.break'));
  const removal = useSetlistRemoval(setlistId, setlistEntries, breakActions, setFailureKey);

  const showEntry = (next: OpenEntry): void => {
    setFailureKey(null);
    setOpenEntry(next);
  };

  const saveSongLineup = (songId: string, defaultLineup: Record<string, string[]>): void => {
    setFailureKey(null);
    updateSong
      .mutateAsync({ id: songId, defaultLineup })
      .catch(failWith('setlist.failure.songDefaults'));
  };

  const updateSetlistEntry = (entryId: string, patch: SetlistEntryPatch): void => {
    setFailureKey(null);
    updateEntry
      .mutateAsync({ setlistId, entryId, ...patch })
      .catch(failWith('setlist.failure.update'));
  };

  const saveSetlistEntry = async (entryId: string, patch: SetlistEntryPatch): Promise<unknown> =>
    updateEntry.mutateAsync({ setlistId, entryId, ...patch });

  if (entriesQuery.isLoading) {
    return <p className="text-meta text-ink-soft italic">{t('common.loading')}</p>;
  }

  const displayFailureKey =
    failureKey ?? (entriesQuery.error === null ? null : 'setlist.failure.load');
  const offeredRemoval = removal.offered;
  const openedIndex =
    openEntry === null ? -1 : setlistEntries.findIndex((entry) => entry.id === openEntry.entryId);
  const openedEntry = setlistEntries[openedIndex];
  const openedSong = openedEntry === undefined ? undefined : songsById[openedEntry.songId];

  const entriesList = (
    <SetlistEntriesList
      entries={setlistEntries}
      visibleEntries={filtered.visibleEntries}
      songsById={songsById}
      transitionViews={transitionViews}
      transitionNotesByPair={transitionNotesByPair}
      inFilteredMode={view === 'my-part'}
      heldInstrumentsByEntryId={heldInstrumentsByEntryId}
      lineupMembers={lineupMembers}
      slotInstruments={instruments}
      knownMemberIds={knownMemberIds}
      lineupChangesByEntryId={lineupChangesByEntryId}
      onAddSongs={() => setPickerOpen(true)}
      onOpen={(entryId) => showEntry({ entryId, focus: 'info' })}
      onRemove={removal.remove}
      onOpenTransition={(songAId, songBId) => setTransitionEditing({ songAId, songBId })}
      {...breakActions.listProps}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      {displayFailureKey === null || openEntry !== null ? null : (
        <p className="m-0 rounded-md bg-danger-soft px-3 py-2 text-meta text-danger" role="alert">
          {t(displayFailureKey)}
        </p>
      )}
      <SetlistViewContent
        view={view}
        entriesList={entriesList}
        memberEntryIds={filtered.visibleEntries.map((entry) => entry.id)}
        shownMember={shownMemberId === null ? undefined : membersById[shownMemberId]}
        lineupGrid={lineupGrid}
        onOpenLineupCell={(entryId) => showEntry({ entryId, focus: 'lineup' })}
        onOpenMember={onSelectMember}
      />
      <BottomActions>
        <ButtonLink
          to={`/setlists/${setlistId}/order`}
          onClick={() => recordProductEvent('setlist_order_opened')}
          variant="secondary"
          icon="reorder"
          size="lg"
          className="max-sm:px-3"
        >
          {t('setlist.order')}
        </ButtonLink>
        <Button
          variant="primary"
          icon="plus"
          size="lg"
          className="max-sm:px-3"
          onClick={() => setPickerOpen(true)}
        >
          {t('setlist.addSongs')}
        </Button>
      </BottomActions>
      <SetlistSongPicker
        open={pickerOpen}
        setlistId={setlistId}
        setlistName={setlistName}
        songs={songs}
        setlistSongIds={setlistEntries.map((entry) => entry.songId)}
        onClose={() => setPickerOpen(false)}
      />
      {transitionEditing === null ? null : (
        <TransitionCommentModal
          songAId={transitionEditing.songAId}
          songBId={transitionEditing.songBId}
          songATitle={songsById[transitionEditing.songAId]?.title ?? ''}
          songBTitle={songsById[transitionEditing.songBId]?.title ?? ''}
          onClose={() => setTransitionEditing(null)}
        />
      )}
      {openEntry === null || openedEntry === undefined || openedSong === undefined ? null : (
        <SetlistEntrySheet
          key={openedEntry.id}
          setlistId={setlistId}
          entry={openedEntry}
          song={toEntrySheetSong(openedSong)}
          position={openedIndex + 1}
          songCount={setlistEntries.length}
          members={members}
          instruments={instruments}
          focus={openEntry.focus}
          signedInMember={signedInMember.data}
          onSave={saveSetlistEntry}
          onUpdate={updateSetlistEntry}
          onSaveSongLineup={(lineup) => saveSongLineup(openedEntry.songId, lineup)}
          failure={failureKey === null ? null : t(failureKey)}
          onRecordTake={() => {
            setOpenEntry(null);
            void recording.start({
              songId: openedEntry.songId,
              songTitle: openedSong.title,
              sessionId: null,
            });
          }}
          onClose={() => setOpenEntry(null)}
        />
      )}
      <RecordingSheetDialogs controller={recording} />
      {offeredRemoval === null ? null : (
        <UndoSnackbar
          message={t('setlist.removed', {
            title: songsById[offeredRemoval.entry.songId]?.title ?? '',
          })}
          undoLabel={t('setlist.undoRemove')}
          onUndo={() => removal.undo(offeredRemoval)}
        />
      )}
    </div>
  );
}
