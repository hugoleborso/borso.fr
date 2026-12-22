export const MODES = ['classic', 'rush'] as const;
export type Mode = (typeof MODES)[number];

export const EXPANSIONS = ['sea', 'cities'] as const;
export type Expansion = (typeof EXPANSIONS)[number];

export const BOT_LEVELS = ['beginner', 'casual', 'solid', 'expert'] as const;
export type BotLevel = (typeof BOT_LEVELS)[number];

export const BOT_STYLES = ['merchant', 'builder', 'cautious'] as const;
export type BotStyle = (typeof BOT_STYLES)[number];

export const DICE_KINDS = ['random', 'balanced'] as const;
export type DiceKind = (typeof DICE_KINDS)[number];

export const MAP_LAYOUTS = ['standard', 'generated'] as const;
export type MapLayout = (typeof MAP_LAYOUTS)[number];

// eslint-disable-next-line no-magic-numbers -- the closed list of table sizes the lobby offers, two to six seats
export type SeatCount = 2 | 3 | 4 | 5 | 6;

export type SeatIndex = number;

export const POINT_TARGET_BOUNDS = { minimum: 3, maximum: 20 } as const;
export const RUSH_CLOCK_BOUNDS = { minimum: 20, maximum: 45 } as const;
export const TURN_TIMER_BOUNDS = { minimum: 30, maximum: 600 } as const;
export const SEAT_COUNT_BOUNDS = { minimum: 2, maximum: 6 } as const;

export const SEAT_KINDS = ['human', 'bot'] as const;
export type SeatKind = (typeof SEAT_KINDS)[number];

export const PLAYER_COLOURS = ['red', 'blue', 'orange', 'white', 'green', 'purple'] as const;
export type PlayerColour = (typeof PLAYER_COLOURS)[number];

export interface BotProfile {
  readonly level: BotLevel;
  readonly style: BotStyle;
}

// @FollowsBlueprint domain-types-module
export interface GameSettings {
  readonly mode: Mode;
  readonly expansions: readonly Expansion[];
  readonly dice: DiceKind;
  readonly mapLayout: MapLayout;
  readonly pointTarget: number;
  readonly friendlyBlocker: boolean;
  readonly rushClockSeconds: number;
  readonly turnTimerSeconds: number | null;
  readonly seatCount: SeatCount;
  readonly mapSeed: string;
}

export const MAXIMUM_NICKNAME_LENGTH = 24;
