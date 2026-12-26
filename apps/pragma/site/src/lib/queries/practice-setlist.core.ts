import type { PracticeSongsSavePlan } from '../../routes/sessions/practice-songs.core';

export interface SavePracticeSongsVariables {
  readonly id: string;
  readonly practiceId: string;
  readonly setlistName: string;
  readonly plan: PracticeSongsSavePlan;
}

export interface PracticeSetlistPlan {
  readonly newSetlists: readonly { id: string; name: string; sessionId: string }[];
  readonly songs: readonly { id: string; setlistId: string; songIds: string[] }[];
}

// @FollowsBlueprint core-decision
export function selectOwnSetlistId(variables: SavePracticeSongsVariables): string | null {
  const { ownSetlistId, addSongIds } = variables.plan;
  if (ownSetlistId !== null) return ownSetlistId;
  return addSongIds.length === 0 ? null : variables.id;
}

// @FollowsBlueprint core-decision
export function planPracticeSetlist(variables: SavePracticeSongsVariables): PracticeSetlistPlan {
  const { id, practiceId, setlistName, plan } = variables;
  const hasNoSong = plan.addSongIds.length === 0;
  if (hasNoSong) return { newSetlists: [], songs: [] };
  const setlistId = plan.ownSetlistId ?? id;
  const isNew = plan.ownSetlistId === null;
  return {
    newSetlists: isNew ? [{ id: setlistId, name: setlistName, sessionId: practiceId }] : [],
    songs: [{ id, setlistId, songIds: [...plan.addSongIds] }],
  };
}

function toError(reason: unknown): Error {
  return reason instanceof Error ? reason : new Error(String(reason));
}

// @FollowsBlueprint core-projection
export function selectErrors(outcomes: readonly PromiseSettledResult<unknown>[]): Error[] {
  return outcomes.flatMap((outcome) =>
    outcome.status === 'fulfilled' ? [] : [toError(outcome.reason)],
  );
}
