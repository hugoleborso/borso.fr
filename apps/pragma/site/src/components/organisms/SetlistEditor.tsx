/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { findKnown, indexRows } from '../../lib/found-row.utils';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { followAnswer, whenAnsweredOrKept } from '../../lib/outbox-saving.setup';
import { useInstrumentsList } from '../../lib/queries/instruments.queries';
import { useSignedInMember } from '../../lib/queries/me.queries';
import { useMembersList } from '../../lib/queries/members.queries';
import {
  type SetlistEntryPatch,
  useDeleteSetlistEntry,
  useRestoreSetlistEntry,
  useSetlistEntries,
  useUpdateSetlistEntry,
} from '../../lib/queries/setlist-entries.queries';
import type { MinimalSetlistEntry } from '../../lib/queries/setlists.utils';
import { type SongRecord, useSongsList, useUpdateSong } from '../../lib/queries/songs.queries';
import { useTransitionCommentsList } from '../../lib/queries/transitions.queries';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { useTimedOffer } from '../molecules/timed-offer.hook';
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
import { toEntrySheetSong } from './setlist-editor.utils';
import { describeHeldInstrumentsByEntryId, filterEntriesForMember } from './setlist-filter.core';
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
  readonly entry: MinimalSetlistEntry;
  readonly song: SongRecord;
  readonly position: number;
  readonly focus: EntrySheetFocus;
}

interface RemovedEntry {
  readonly entry: MinimalSetlistEntry;
  readonly precedingIds: readonly string[];
  readonly title: string;
}

const NO_ROWS: readonly never[] = [];
const UNDO_WINDOW_MS = 6_000;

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
  const removeEntry = useDeleteSetlistEntry();
  const restoreEntry = useRestoreSetlistEntry();
  const removal = useTimedOffer<RemovedEntry>(UNDO_WINDOW_MS);
  const updateSong = useUpdateSong();
  const recording = useRecordingSheet();
  const signedInMember = useSignedInMember();

  const [transitionEditing, setTransitionEditing] = useState<TransitionPair | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [openEntry, setOpenEntry] = useState<OpenEntry | null>(null);

  const setlistEntries = useMemo(() => entriesQuery.data?.entries ?? NO_ROWS, [entriesQuery.data]);
  const songs = useMemo(() => songsQuery.data?.songs ?? NO_ROWS, [songsQuery.data]);
  const instruments = useMemo(
    () => instrumentsQuery.data?.instruments ?? NO_ROWS,
    [instrumentsQuery.data],
  );
  const members = useMemo(() => membersQuery.data?.members ?? NO_ROWS, [membersQuery.data]);

  const songsById = useMemo(() => indexRows(songsQuery.data?.songs), [songsQuery.data]);
  const membersById = useMemo(() => indexRows(membersQuery.data?.members), [membersQuery.data]);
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
        instruments: instrumentsQuery.data?.instruments,
        membersById,
        instrumentsById: indexRows(instrumentsQuery.data?.instruments),
      }),
    [setlistEntries, songsById, instrumentsQuery.data, membersById],
  );

  const transitionNotesByPair = useMemo(
    () =>
      commentsQuery.data === undefined
        ? undefined
        : indexTransitionComments(commentsQuery.data.comments),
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
    () =>
      indexLineupChangesTonight({
        entries: setlistEntries,
        songsById,
        members,
        instruments: instrumentsQuery.data?.instruments,
      }),
    [setlistEntries, songsById, members, instrumentsQuery.data],
  );
  const lineupGrid = useMemo(
    () => buildLineupGrid({ entries: setlistEntries, songsById, members, instruments }),
    [setlistEntries, songsById, members, instruments],
  );

  const breakActions = useSetlistBreakActions(setlistId);

  const updateSetlistEntry = (entryId: string, patch: SetlistEntryPatch): void => {
    updateEntry.mutate({ setlistId, entryId, ...patch });
  };

  const removeSetlistEntry = (entryId: string): void => {
    const index = setlistEntries.findIndex((entry) => entry.id === entryId);
    const entry = setlistEntries[index];
    if (entry === undefined) return;
    const precedingIds = breakActions.rememberPlace(entryId);
    const undoBreaks = breakActions.withdrawSong(index);
    const title = findKnown(songsById, entry.songId)?.title ?? '';
    const removed = { entry, precedingIds, title };
    removeEntry.mutateAsync({ setlistId, entryId }).catch(() => {
      undoBreaks();
      removal.withdraw(removed);
    });
    removal.present(removed);
  };

  const undoRemoval = (removed: RemovedEntry): void => {
    const { entry, precedingIds } = removed;
    removal.withdraw(removed);
    const index = setlistEntries.findLastIndex(({ id }) => precedingIds.includes(id)) + 1;
    const { takeBreaksBack, sendOrder, settleOrder } = breakActions.returnSong(
      entry.id,
      precedingIds,
    );
    followAnswer(restoreEntry.mutateAsync({ setlistId, entry, index }), {
      onKept: sendOrder,
      onAnswered: () => void settleOrder(),
      onRefused: takeBreaksBack,
    });
  };

  const saveSetlistEntry = async (entryId: string, patch: SetlistEntryPatch): Promise<void> =>
    whenAnsweredOrKept(updateEntry.mutateAsync({ setlistId, entryId, ...patch }));

  const outcome = selectReadOutcome([entriesQuery, songsQuery]);
  if (outcome !== 'read') return <ReadStatus outcome={outcome} />;

  const offeredRemoval = removal.offered;
  const findEntry = (entryId: string): Omit<OpenEntry, 'focus'> | null => {
    const index = setlistEntries.findIndex(({ id }) => id === entryId);
    const entry = setlistEntries[index];
    const song = entry === undefined ? undefined : findKnown(songsById, entry.songId);
    return entry === undefined || song === undefined ? null : { entry, song, position: index + 1 };
  };
  const openSheet = (entryId: string, focus: EntrySheetFocus): void => {
    const found = findEntry(entryId);
    if (found !== null) setOpenEntry({ ...found, focus });
  };
  const opened = openEntry === null ? null : (findEntry(openEntry.entry.id) ?? openEntry);

  const entriesList = (
    <SetlistEntriesList
      entries={setlistEntries}
      visibleEntries={filtered.visibleEntries}
      songsById={songsById}
      transitionViews={breakActions.listProps.breaks === undefined ? NO_ROWS : transitionViews}
      transitionNotesByPair={transitionNotesByPair}
      inFilteredMode={view === 'my-part'}
      heldInstrumentsByEntryId={heldInstrumentsByEntryId}
      lineupMembers={lineupMembers}
      slotInstruments={instruments}
      knownMemberIds={knownMemberIds}
      lineupChangesByEntryId={lineupChangesByEntryId}
      onAddSongs={() => setPickerOpen(true)}
      onOpen={(entryId) => openSheet(entryId, 'info')}
      onRemove={removeSetlistEntry}
      onOpenTransition={(songAId, songBId) => setTransitionEditing({ songAId, songBId })}
      {...breakActions.listProps}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      <SetlistViewContent
        view={view}
        entriesList={entriesList}
        memberEntryIds={filtered.visibleEntries.map((entry) => entry.id)}
        shownMember={shownMemberId === null ? undefined : findKnown(membersById, shownMemberId)}
        lineupGrid={lineupGrid}
        lineupOutcome={selectReadOutcome([membersQuery, instrumentsQuery])}
        onOpenLineupCell={(entryId) => openSheet(entryId, 'lineup')}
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
          {t('setlist.addSongsBesideOrder')}
        </Button>
      </BottomActions>
      <SetlistSongPicker
        open={pickerOpen}
        setlistId={setlistId}
        setlistName={setlistName}
        songs={songs}
        areSongsRead={songsQuery.data !== undefined}
        setlistSongIds={setlistEntries.map((entry) => entry.songId)}
        onClose={() => setPickerOpen(false)}
      />
      {transitionEditing === null ? null : (
        <TransitionCommentModal
          songAId={transitionEditing.songAId}
          songBId={transitionEditing.songBId}
          songATitle={findKnown(songsById, transitionEditing.songAId)?.title ?? ''}
          songBTitle={findKnown(songsById, transitionEditing.songBId)?.title ?? ''}
          onClose={() => setTransitionEditing(null)}
        />
      )}
      {openEntry === null || opened === null ? null : (
        <SetlistEntrySheet
          key={opened.entry.id}
          setlistId={setlistId}
          entry={opened.entry}
          song={toEntrySheetSong(opened.song)}
          position={opened.position}
          songCount={setlistEntries.length}
          members={members}
          instruments={instruments}
          focus={openEntry.focus}
          signedInMember={signedInMember.data}
          onSave={saveSetlistEntry}
          onUpdate={updateSetlistEntry}
          onSaveSongLineup={(lineup) =>
            updateSong.mutate({ id: opened.entry.songId, defaultLineup: lineup })
          }
          onRecordTake={() => {
            setOpenEntry(null);
            void recording.start({
              songId: opened.entry.songId,
              songTitle: opened.song.title,
              sessionId: null,
            });
          }}
          onClose={() => setOpenEntry(null)}
        />
      )}
      <RecordingSheetDialogs controller={recording} />
      {offeredRemoval === null ? null : (
        <UndoSnackbar
          message={t('setlist.removed', { title: offeredRemoval.title })}
          undoLabel={t('setlist.undoRemove')}
          onUndo={() => undoRemoval(offeredRemoval)}
        />
      )}
    </div>
  );
}
