/** @Feature setlists */

import type { JSX } from 'react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectReadOutcome } from '../../lib/read-outcome.utils';
import { ReadStatus } from '../molecules/ReadStatus';
import { followSaving, whenSaved } from '../../lib/outbox-saving.setup';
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
import { useSongsList, useUpdateSong } from '../../lib/queries/songs.queries';
import { useTransitionCommentsList } from '../../lib/queries/transitions.queries';
import { BottomActions } from '../atoms/BottomActions';
import { Button } from '../atoms/Button';
import { ButtonLink } from '../atoms/ButtonLink';
import { SectionTabs } from '../molecules/SectionTabs';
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
import { indexById, toEntrySheetSong, type SetlistFailureKey } from './setlist-editor.utils';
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
  readonly onSelectView: (view: SetlistEditorView) => void;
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

interface RemovedEntry {
  readonly entry: MinimalSetlistEntry;
  readonly index: number;
  readonly title: string;
  readonly putBreaksBack: () => void;
}

const NO_ROWS: readonly never[] = [];
const UNDO_WINDOW_MS = 6_000;

// @FollowsBlueprint organism-query-owning
export function SetlistEditor({
  setlistId,
  setlistName,
  view,
  memberId,
  onSelectView,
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

  const openEntrySheet = (opened: OpenEntry): void => {
    setFailureKey(null);
    setOpenEntry(opened);
  };
  const failWith = (key: SetlistFailureKey) => (): void => setFailureKey(key);
  const breakActions = useSetlistBreakActions(setlistId, failWith('setlist.failure.break'));

  const updateSetlistEntry = (entryId: string, patch: SetlistEntryPatch): void => {
    updateEntry.mutate(
      { setlistId, entryId, ...patch },
      { onError: failWith('setlist.failure.update') },
    );
  };

  const removeSetlistEntry = (entryId: string): void => {
    const index = setlistEntries.findIndex((entry) => entry.id === entryId);
    const entry = setlistEntries[index];
    if (entry === undefined) return;
    const failRemoval = breakActions.withdrawSong(index, failWith('setlist.failure.remove'));
    removeEntry.mutate({ setlistId, entryId }, { onError: failRemoval });
    const putBreaksBack = breakActions.rememberPlacement(index);
    removal.present({ entry, index, title: songsById[entry.songId]?.title ?? '', putBreaksBack });
  };

  const undoRemoval = (removed: RemovedEntry): void => {
    removal.withdraw();
    followSaving(
      restoreEntry.mutateAsync({ setlistId, entry: removed.entry, index: removed.index }),
      {
        onError: failWith('setlist.failure.restore'),
        onSaved: () => undefined,
        onSavedAnywhere: removed.putBreaksBack,
      },
    );
  };

  const saveSetlistEntry = async (entryId: string, patch: SetlistEntryPatch): Promise<void> =>
    whenSaved(updateEntry.mutateAsync({ setlistId, entryId, ...patch }));

  const outcome = selectReadOutcome([entriesQuery]);
  if (outcome !== 'read') return <ReadStatus outcome={outcome} />;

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
      onOpen={(entryId) => openEntrySheet({ entryId, focus: 'info' })}
      onRemove={removeSetlistEntry}
      onOpenTransition={(songAId, songBId) => setTransitionEditing({ songAId, songBId })}
      {...breakActions.listProps}
    />
  );

  return (
    <div className="flex flex-col gap-2">
      <SectionTabs
        label={t('setlist.viewLabel')}
        tabs={[
          { value: 'songs', label: t('setlist.viewSongs'), icon: 'song' },
          { value: 'lineup', label: t('setlist.viewLineup'), icon: 'members' },
          { value: 'my-part', label: t('setlist.viewMyPart'), icon: 'user' },
        ]}
        value={view}
        onChange={onSelectView}
      />
      {openEntry !== null || displayFailureKey === null ? null : (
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
        onOpenLineupCell={(entryId) => openEntrySheet({ entryId, focus: 'lineup' })}
        onOpenMember={onSelectMember}
      />
      <BottomActions>
        <ButtonLink
          to={`/setlists/${setlistId}/order`}
          onClick={() => recordProductEvent('setlist_order_opened')}
          variant="secondary"
          icon="reorder"
          size="lg"
        >
          {t('setlist.order')}
        </ButtonLink>
        <Button variant="primary" icon="plus" size="lg" onClick={() => setPickerOpen(true)}>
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
          failureKey={failureKey}
          signedInMember={signedInMember.data}
          onSave={saveSetlistEntry}
          onUpdate={updateSetlistEntry}
          onSaveSongLineup={(lineup) =>
            updateSong.mutate(
              { id: openedEntry.songId, defaultLineup: lineup },
              { onError: failWith('setlist.failure.songDefaults') },
            )
          }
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
          message={t('setlist.removed', { title: offeredRemoval.title })}
          undoLabel={t('setlist.undoRemove')}
          onUndo={() => undoRemoval(offeredRemoval)}
        />
      )}
    </div>
  );
}
