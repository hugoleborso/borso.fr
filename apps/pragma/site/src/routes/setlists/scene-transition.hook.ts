/** @Feature setlists */

import { findKnown, type RowsById } from '../../lib/found-row.utils';
import { type Lineup, resolveLineup } from '@domain/lineup.core';
import { useMembersList } from '../../lib/queries/members.queries';
import { useTransitionComment } from '../../lib/queries/transitions.queries';
import {
  buildSceneHeadline,
  type SceneEntryInput,
  type SceneSongInput,
} from './setlist-scene.core';
import {
  buildSceneTransition,
  type SceneTransition,
  type SceneTransitionInstrumentInput,
} from './scene-transition.core';

interface TransitionEntryInput extends SceneEntryInput {
  readonly lineupOverride?: Lineup | null;
}

interface TransitionSongInput extends SceneSongInput {
  readonly id: string;
  readonly defaultLineup: Lineup;
}

export interface SceneTransitionPreviewInput {
  readonly song: TransitionSongInput | undefined;
  readonly nextEntry: TransitionEntryInput | undefined;
  readonly songsById: RowsById<TransitionSongInput>;
  readonly currentLineup: Lineup;
  readonly instruments: readonly SceneTransitionInstrumentInput[] | undefined;
}

export interface SceneTransitionPreviewContent {
  readonly nextTitle: string;
  readonly nextTonality: string | null;
  readonly transition: SceneTransition | null;
  readonly note: string;
}

const NO_MEMBERS: readonly never[] = [];

// @FollowsBlueprint query-module
export function useSceneTransitionPreview(
  input: SceneTransitionPreviewInput,
): SceneTransitionPreviewContent | null {
  const membersQuery = useMembersList();
  const { song, nextEntry, instruments } = input;
  const nextSong =
    nextEntry === undefined ? undefined : findKnown(input.songsById, nextEntry.songId);
  const commentQuery = useTransitionComment(
    // Stryker disable next-line StringLiteral: equivalent mutant, the read is disabled without a song on stage, so the placeholder goes nowhere
    song?.id ?? '',
    // Stryker disable next-line StringLiteral: equivalent mutant, the read is disabled without a next song, so the placeholder goes nowhere
    nextSong?.id ?? '',
    song !== undefined && nextSong !== undefined,
  );
  // Stryker disable next-line ConditionalExpression: equivalent mutant, there is no next song without a next entry
  if (nextEntry === undefined || nextSong === undefined) return null;
  const headline = buildSceneHeadline(nextEntry, nextSong);
  return {
    nextTitle: nextSong.title,
    nextTonality: headline.tonalityLabel,
    transition:
      instruments === undefined
        ? null
        : buildSceneTransition({
            currentLineup: input.currentLineup,
            nextLineup: resolveLineup(nextSong.defaultLineup, nextEntry.lineupOverride ?? null),
            // eslint-disable-next-line borso/no-default-on-unread-data -- a transition draws the members it knows, and its risk is read from the lineups
            members: membersQuery.data?.members ?? NO_MEMBERS,
            instruments,
          }),
    // eslint-disable-next-line borso/no-default-on-unread-data -- an unread note is not drawn, and no sentence says there is none
    note: commentQuery.data?.comment.comment ?? '',
  };
}
