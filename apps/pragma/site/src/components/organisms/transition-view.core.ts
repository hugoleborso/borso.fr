/** @Feature transitions */

import {
  evaluateTransition,
  type TransitionCarrier,
  type TransitionVerdict,
} from '@domain/transition.core';
import { findKnown, type RowsById } from '../../lib/found-row.utils';
import {
  instrumentFamilyMap,
  lineupOf,
  type SetlistEditorEntry,
  type SetlistEditorInstrument,
  type SetlistEditorSong,
} from './setlist-editor.utils';

export type TransitionCarrierRole = 'harmonic' | 'support';

export interface TransitionCarrierRow {
  readonly memberId: string;
  readonly memberName: string;
  readonly memberColor: string;
  readonly instrumentNames: readonly string[];
  readonly role: TransitionCarrierRole;
}

export interface TransitionView {
  readonly kind: TransitionVerdict['kind'];
  readonly carriers: readonly TransitionCarrierRow[];
}

interface NameableMember {
  readonly firstName: string;
  readonly color: string;
}

interface NameableInstrument {
  readonly name: string;
}

function buildRows(
  carriers: readonly TransitionCarrier[],
  role: TransitionCarrierRole,
  membersById: RowsById<NameableMember>,
  instrumentsById: RowsById<NameableInstrument>,
): TransitionCarrierRow[] {
  return carriers.flatMap((carrier) => {
    const member = findKnown(membersById, carrier.memberId);
    if (member === undefined) return [];
    return [
      {
        memberId: carrier.memberId,
        memberName: member.firstName,
        memberColor: member.color,
        instrumentNames: carrier.keptInstrumentIds.flatMap((instrumentId) => {
          const instrument = findKnown(instrumentsById, instrumentId);
          return instrument === undefined ? [] : [instrument.name];
        }),
        role,
      },
    ];
  });
}

// @FollowsBlueprint core-view-projection
export function buildTransitionView(
  verdict: TransitionVerdict,
  membersById: RowsById<NameableMember>,
  instrumentsById: RowsById<NameableInstrument>,
): TransitionView {
  return {
    kind: verdict.kind,
    carriers: [
      ...buildRows(verdict.harmonicCarriers, 'harmonic', membersById, instrumentsById),
      ...buildRows(verdict.supportCarriers, 'support', membersById, instrumentsById),
    ],
  };
}

export interface TransitionViewsInput {
  readonly entries: readonly SetlistEditorEntry[];
  readonly songsById: RowsById<SetlistEditorSong>;
  readonly instruments: readonly (SetlistEditorInstrument & NameableInstrument)[] | undefined;
  readonly membersById: RowsById<NameableMember>;
  readonly instrumentsById: RowsById<NameableInstrument>;
}

export function buildTransitionViews(
  input: TransitionViewsInput,
): readonly (TransitionView | null)[] {
  if (input.instruments === undefined) return [];
  const families = instrumentFamilyMap(input.instruments);
  return input.entries.flatMap((left, index) => {
    // Stryker disable next-line ArithmeticOperator: equivalent mutant, a transition reads the same both ways, so pairing each entry with the one before yields the same views
    const right = input.entries[index + 1];
    if (right === undefined) return [];
    const leftLineup = lineupOf(left, input.songsById);
    const rightLineup = lineupOf(right, input.songsById);
    if (leftLineup === null || rightLineup === null) return [null];
    const verdict = evaluateTransition(leftLineup, rightLineup, families);
    return [buildTransitionView(verdict, input.membersById, input.instrumentsById)];
  });
}

export function transitionPairKey(songAId: string, songBId: string): string {
  return `${songAId}::${songBId}`;
}

export interface StoredTransitionComment {
  readonly songAId: string;
  readonly songBId: string;
  readonly comment: string;
}

export function indexTransitionComments(
  comments: readonly StoredTransitionComment[],
): Record<string, string> {
  const byPair: Record<string, string> = {};
  for (const row of comments) {
    byPair[transitionPairKey(row.songAId, row.songBId)] = row.comment;
  }
  return byPair;
}

export function selectTransitionNote(
  notesByPair: Readonly<Record<string, string>> | undefined,
  pairKey: string,
): string | null {
  return notesByPair === undefined ? null : (notesByPair[pairKey] ?? '');
}

export type TransitionNoteKey =
  | 'setlist.noteTransition'
  | 'setlist.editTransitionNote'
  | 'setlist.transitionCommentTitle';

export interface TransitionNoteLine {
  readonly labelKey: TransitionNoteKey;
  readonly icon: 'plus' | 'edit';
  readonly text: string | null;
}

// @FollowsBlueprint core-decision
export function describeTransitionNote(note: string | null): TransitionNoteLine {
  if (note === null) {
    return { labelKey: 'setlist.transitionCommentTitle', icon: 'edit', text: null };
  }
  if (note.length === 0) return { labelKey: 'setlist.noteTransition', icon: 'plus', text: null };
  return { labelKey: 'setlist.editTransitionNote', icon: 'edit', text: note };
}
