import type { Resource } from '@domain/board/board.types';
import type { Mode, SeatIndex } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';
import type { MomentDay } from './history-format.utils';

export type AwardKind = 'longest-road' | 'largest-army';
export type MomentKind = AwardKind | 'victory';

export const FILTER_KEY = {
  all: 'filter.all',
  classic: 'filter.classic',
  rush: 'filter.rush',
} as const satisfies Record<'all' | Mode, string>;

const MODE_KEY = { classic: 'mode.classic', rush: 'mode.rush' } as const satisfies Record<
  Mode,
  string
>;

const UNFINISHED_KEY = { lobby: 'status.lobby', live: 'status.live' } as const;

export const MOMENT_DAY_KEY = {
  today: 'moment.today',
  yesterday: 'moment.yesterday',
} as const satisfies Record<Exclude<MomentDay, 'earlier'>, string>;

export const OPEN_GAME_KEY = {
  today: 'row.openToday',
  yesterday: 'row.openYesterday',
  earlier: 'row.openEarlier',
} as const satisfies Record<MomentDay, string>;

export const AWARD_KEY = {
  'longest-road': 'stats.award.longest-road',
  'largest-army': 'stats.award.largest-army',
} as const satisfies Record<AwardKind, string>;

export const RESOURCE_KEY = {
  wood: 'stats.resource.wood',
  brick: 'stats.resource.brick',
  wheat: 'stats.resource.wheat',
  wool: 'stats.resource.wool',
  ore: 'stats.resource.ore',
} as const satisfies Record<Resource, string>;

export function selectMomentAward(
  kind: MomentKind,
): `award.${Exclude<MomentKind, 'victory'>}` | null {
  return kind === 'victory' ? null : `award.${kind}`;
}

export const MOMENT_KIND_KEY = {
  'longest-road': 'summary.moment.longest-road',
  'largest-army': 'summary.moment.largest-army',
  victory: 'summary.moment.victory',
} as const satisfies Record<MomentKind, string>;

// @FollowsBlueprint core-lookup-table
export function selectRowStatusKey(
  status: GameStatus,
  mode: Mode,
): (typeof MODE_KEY)[Mode] | (typeof UNFINISHED_KEY)[keyof typeof UNFINISHED_KEY] {
  return status === 'finished' ? MODE_KEY[mode] : UNFINISHED_KEY[status];
}

export const ROW_MODE_KEY = {
  classic: 'row.mode.classic',
  rush: 'row.mode.rush',
} as const satisfies Record<Mode, string>;

const OPEN_ROW_STATE_KEY = { lobby: 'row.state.lobby', live: 'row.state.live' } as const;

export type RowStateKey =
  | (typeof OPEN_ROW_STATE_KEY)[keyof typeof OPEN_ROW_STATE_KEY]
  | 'row.state.won'
  | 'row.state.lost'
  | 'row.state.noWinner';

export function selectRowStateKey(
  status: GameStatus,
  winner: SeatIndex | null,
  ownWinningPoints: number | null,
): RowStateKey {
  if (status !== 'finished') return OPEN_ROW_STATE_KEY[status];
  if (ownWinningPoints !== null) return 'row.state.won';
  return winner === null ? 'row.state.noWinner' : 'row.state.lost';
}
