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
  const setlistId = selectOwnSetlistId(variables);
  const hasNoSong = plan.addSongIds.length === 0;
  if (setlistId === null || hasNoSong) return { newSetlists: [], songs: [] };
  const isNew = plan.ownSetlistId === null;
  return {
    newSetlists: isNew ? [{ id: setlistId, name: setlistName, sessionId: practiceId }] : [],
    songs: [{ id, setlistId, songIds: [...plan.addSongIds] }],
  };
}

// @FollowsBlueprint core-projection
export function selectErrors(outcomes: readonly PromiseSettledResult<unknown>[]): Error[] {
  return outcomes.flatMap((outcome) =>
    outcome.status === 'rejected' && outcome.reason instanceof Error ? [outcome.reason] : [],
  );
}
