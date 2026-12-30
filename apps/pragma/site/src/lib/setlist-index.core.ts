/** @Feature setlists */

import type { ReadOutcome } from './read-outcome.utils';

export interface IndexSession {
  readonly id: string;
  readonly kind: string;
  readonly date: string;
  readonly venue: string | null;
}

export interface IndexSetlist {
  readonly id: string;
  readonly name: string;
  readonly status: 'voting' | 'locked';
  readonly songCount: number;
  readonly sessionIds: readonly string[];
}

const CONCERT_SESSION_KIND = 'concert';

export interface SetlistIndexRow<TSession extends IndexSession> {
  readonly id: string;
  readonly name: string;
  readonly isVoting: boolean;
  readonly songCount: number;
  readonly sessions: TSession[];
}

function compareRows(
  left: SetlistIndexRow<IndexSession>,
  right: SetlistIndexRow<IndexSession>,
): number {
  const leftLatest = left.sessions[0];
  const rightLatest = right.sessions[0];
  if (leftLatest === undefined && rightLatest === undefined) {
    return left.name.localeCompare(right.name);
  }
  if (leftLatest === undefined) return -1;
  if (rightLatest === undefined) return 1;
  const byLatestSession = rightLatest.date.localeCompare(leftLatest.date);
  if (byLatestSession !== 0) return byLatestSession;
  return left.name.localeCompare(right.name);
}

// @FollowsBlueprint utils-pure-module
export function buildSetlistIndexRows<TSession extends IndexSession>(
  setlists: readonly IndexSetlist[],
  sessions: readonly TSession[],
): SetlistIndexRow<TSession>[] {
  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const rows = setlists.map((setlist) => ({
    id: setlist.id,
    name: setlist.name,
    isVoting: setlist.status === 'voting',
    songCount: setlist.songCount,
    sessions: setlist.sessionIds
      .map((sessionId) => sessionById.get(sessionId))
      .filter((session): session is TSession => session !== undefined)
      .toSorted((left, right) => right.date.localeCompare(left.date)),
  }));
  return rows.toSorted(compareRows);
}

// @FollowsBlueprint core-projection
export function selectConcertSessionId(sessions: readonly IndexSession[]): string | null {
  const concerts = sessions.filter((session) => session.kind === CONCERT_SESSION_KIND);
  const latest = concerts.toSorted((left, right) => right.date.localeCompare(left.date))[0];
  return latest?.id ?? null;
}

// @FollowsBlueprint core-decision
export function isPracticeSetlist(
  sessionIds: readonly string[],
  sessions: readonly IndexSession[],
): boolean {
  const linkedKinds = sessions
    .filter((session) => sessionIds.includes(session.id))
    .map((session) => session.kind);
  return linkedKinds.length > 0 && !linkedKinds.includes(CONCERT_SESSION_KIND);
}

// @FollowsBlueprint core-decision
export function isSetlistListShown(outcome: ReadOutcome, rowCount: number): boolean {
  return outcome === 'read' || rowCount > 0;
}
