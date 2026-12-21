import type { HistoryCursor } from './history.types';

const SEPARATOR = '~';

// @FollowsBlueprint core-decision
export function writeHistoryCursor(cursor: HistoryCursor): string {
  return Buffer.from(`${cursor.playedAt.toISOString()}${SEPARATOR}${cursor.gameCode}`).toString(
    'base64url',
  );
}

export function readHistoryCursor(text: string): HistoryCursor | null {
  const parts = Buffer.from(text, 'base64url').toString('utf8').split(SEPARATOR);
  const playedAt = new Date(String(parts[0]));
  const gameCode = parts.slice(1).join(SEPARATOR);
  if (Number.isNaN(playedAt.getTime()) || gameCode.length === 0) return null;
  return { playedAt, gameCode };
}

export interface HistoryPageCut<TSeat> {
  readonly page: readonly TSeat[];
  readonly next: string | null;
}

export function cutHistoryPage<
  TSeat extends { readonly playedAt: Date; readonly gameCode: string },
>(seats: readonly TSeat[], pageSize: number): HistoryPageCut<TSeat> {
  const last = seats.length > pageSize ? seats[pageSize - 1] : undefined;
  return {
    page: seats.slice(0, pageSize),
    next:
      last === undefined
        ? null
        : writeHistoryCursor({ playedAt: last.playedAt, gameCode: last.gameCode }),
  };
}
