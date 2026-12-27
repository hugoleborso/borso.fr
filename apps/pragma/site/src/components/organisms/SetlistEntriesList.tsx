/** @Feature setlists */

import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../atoms/Icon';
import { ListRow } from '../molecules/ListRow';
import { findKnown, type RowsById } from '../../lib/found-row.utils';
import { warnIfOrphanMemberIds } from './orphan-member-warn.adapter';
import { type SetlistEntryLineupChange, SetlistEntryRow } from './SetlistEntryRow';
import {
  compactLineup,
  lineupOf,
  type SetlistEditorEntry,
  type SetlistEditorSong,
  tonalityLabelFor,
} from './setlist-editor.utils';
import { buildLineupColumn, type SlotInstrument } from '../molecules/lineup-slots.core';
import { SetlistBreakRow } from './SetlistBreakRow';
import { groupBreaksBySongsBefore, type PlacedBreak } from './setlist-breaks.core';
import { TransitionStrip } from './TransitionStrip';
import {
  selectTransitionNote,
  type TransitionView,
  transitionPairKey,
} from './transition-view.core';
import type { HeldInstrumentGlyph } from '../molecules/HeldInstrumentGlyphs';

const NO_HELD_INSTRUMENTS: readonly HeldInstrumentGlyph[] = [];
const NO_CHANGE: readonly SetlistEntryLineupChange[] = [];
const NO_BREAK: readonly PlacedBreak[] = [];
const POSITION_DIGITS = 2;

interface ListEntry extends SetlistEditorEntry {
  readonly id: string;
  readonly keyOverride: string | null;
  readonly capo: number | null;
  readonly notes: string;
}

interface LineupMember {
  readonly id: string;
  readonly name: string;
  readonly color: string;
}

export interface SetlistEntriesListProps {
  readonly entries: readonly ListEntry[];
  readonly visibleEntries: readonly ListEntry[];
  readonly songsById: RowsById<SetlistEditorSong>;
  readonly transitionViews: readonly (TransitionView | null)[];
  readonly transitionNotesByPair: Readonly<Record<string, string>> | undefined;
  readonly inFilteredMode: boolean;
  readonly heldInstrumentsByEntryId: Readonly<Record<string, readonly HeldInstrumentGlyph[]>>;
  readonly lineupMembers: readonly LineupMember[];
  readonly slotInstruments: readonly SlotInstrument[];
  readonly knownMemberIds: ReadonlySet<string>;
  readonly lineupChangesByEntryId: Readonly<Record<string, readonly SetlistEntryLineupChange[]>>;
  readonly onAddSongs?: () => void;
  readonly onOpen: (entryId: string) => void;
  readonly onRemove: (entryId: string) => void;
  readonly onOpenTransition: (leftSongId: string, rightSongId: string) => void;
  readonly breaks?: readonly PlacedBreak[] | undefined;
  readonly onAddBreakAfter?: (entryId: string) => void;
  readonly onRenameBreak?: (breakId: string, label: string) => void;
  readonly onRemoveBreak?: (breakId: string) => void;
}

const NO_SOURCE_TRACKS: readonly never[] = [];

// @FollowsBlueprint organism-presentational
export function SetlistEntriesList(props: SetlistEntriesListProps): JSX.Element {
  const { t } = useTranslation();
  const breaksBySongsBefore = groupBreaksBySongsBefore(
    props.inFilteredMode ? NO_BREAK : (props.breaks ?? NO_BREAK),
  );
  const renderBreaks = (songsBefore: number): JSX.Element[] =>
    (breaksBySongsBefore.get(songsBefore) ?? NO_BREAK).map((setlistBreak) => (
      <SetlistBreakRow
        key={setlistBreak.id}
        label={setlistBreak.label}
        onRename={(label) => props.onRenameBreak?.(setlistBreak.id, label)}
        onRemove={() => props.onRemoveBreak?.(setlistBreak.id)}
      />
    ));
  const trailingBreakCounts = [...breaksBySongsBefore.keys()].filter(
    (songsBefore) => songsBefore >= props.entries.length,
  );
  const renderTransitionBefore = (fullIndex: number): JSX.Element | null => {
    if (props.inFilteredMode || breaksBySongsBefore.has(fullIndex)) return null;
    const leftEntry = props.entries[fullIndex - 1];
    const rightEntry = props.entries[fullIndex];
    if (leftEntry === undefined || rightEntry === undefined) return null;
    return (
      <TransitionStrip
        view={props.transitionViews[fullIndex - 1] ?? null}
        note={selectTransitionNote(
          props.transitionNotesByPair,
          transitionPairKey(leftEntry.songId, rightEntry.songId),
        )}
        onOpenNote={() => props.onOpenTransition(leftEntry.songId, rightEntry.songId)}
      />
    );
  };

  return (
    <ul
      // eslint-disable-next-line borso/no-vertical-scroll-container -- the songs of the setlist, the one list of a page that does not scroll
      className="relative m-0 flex min-h-0 flex-1 list-none flex-col overflow-y-auto overscroll-contain p-0 *:shrink-0"
    >
      {props.visibleEntries.map((entry, visibleIndex) => {
        const song = findKnown(props.songsById, entry.songId);
        const lineupRaw = lineupOf(entry, props.songsById);
        if (lineupRaw !== null)
          warnIfOrphanMemberIds(lineupRaw, props.knownMemberIds, entry.songId);
        const fullIndex = props.entries.indexOf(entry);
        const lineupColumn = buildLineupColumn({
          instruments: props.slotInstruments,
          lineup: compactLineup(lineupRaw),
          members: props.lineupMembers,
        });
        return [
          ...renderBreaks(fullIndex),
          <SetlistEntryRow
            key={entry.id}
            position={props.inFilteredMode ? visibleIndex + 1 : fullIndex + 1}
            heldInstruments={props.heldInstrumentsByEntryId[entry.id] ?? NO_HELD_INSTRUMENTS}
            isMemberView={props.inFilteredMode}
            entryId={entry.id}
            title={song?.title ?? ''}
            deezerAlbumId={song?.deezerAlbumId ?? null}
            sourceTracks={song?.sourceTracks ?? NO_SOURCE_TRACKS}
            artist={song?.artist ?? ''}
            keyLabel={entry.keyOverride ?? tonalityLabelFor(song)}
            capo={entry.capo}
            notes={entry.notes}
            lineupColumn={lineupColumn}
            lineupChanges={props.lineupChangesByEntryId[entry.id] ?? NO_CHANGE}
            transitionBefore={renderTransitionBefore(fullIndex)}
            onOpen={() => props.onOpen(entry.id)}
            onRemove={props.onRemove}
            onAddBreakAfter={props.inFilteredMode ? undefined : props.onAddBreakAfter}
          />,
        ];
      })}
      {trailingBreakCounts.flatMap(renderBreaks)}
      {props.onAddSongs === undefined || props.inFilteredMode ? null : (
        <li>
          <ListRow
            onClick={props.onAddSongs}
            isChevronShown={false}
            className="min-h-14 gap-2 border-b border-dashed border-rule py-2 text-ink-soft"
          >
            <span className="w-5 shrink-0 text-right font-mono text-label text-ink-faint">
              {String(props.entries.length + 1).padStart(POSITION_DIGITS, '0')}
            </span>
            <Icon name="plus" className="text-accent" />
            <span className="text-body">{t('setlist.addSongs')}</span>
          </ListRow>
        </li>
      )}
    </ul>
  );
}
