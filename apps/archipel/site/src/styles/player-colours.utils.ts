import { PLAYER_COLOURS, type PlayerColour, type SeatIndex } from '@domain/game-settings.types';

export const PAINT_NAMES = ['red', 'blue', 'white', 'orange', 'pink', 'black'] as const;

export type PaintName = (typeof PAINT_NAMES)[number];

export interface SeatPaint {
  readonly fill: string;
  readonly edge: string;
  readonly body: string;
  readonly ink: string;
}

const DARK_INK = 'var(--color-ink)';
const LIGHT_INK = 'var(--color-on-dark)';

const PAINT_OF_PLAYER_COLOUR: Readonly<Record<PlayerColour, PaintName>> = {
  red: 'red',
  blue: 'blue',
  orange: 'orange',
  white: 'white',
  green: 'pink',
  purple: 'black',
};

const INK_OF_PAINT: Readonly<Record<PaintName, string>> = {
  red: LIGHT_INK,
  blue: LIGHT_INK,
  white: DARK_INK,
  orange: DARK_INK,
  pink: DARK_INK,
  black: LIGHT_INK,
};

const BODY_OF_PAINT: Readonly<Record<PaintName, string>> = {
  red: 'var(--color-player-red)',
  blue: 'var(--color-player-blue)',
  white: 'var(--color-player-white)',
  orange: 'var(--color-player-orange)',
  pink: 'var(--color-player-pink)',
  black: 'var(--color-player-black-body)',
};

// @FollowsBlueprint utils-pure-module
export function paintPlayerColour(colour: PlayerColour): SeatPaint {
  const name = PAINT_OF_PLAYER_COLOUR[colour];
  return {
    fill: `var(--color-player-${name})`,
    edge: `var(--color-player-${name}-edge)`,
    body: BODY_OF_PAINT[name],
    ink: INK_OF_PAINT[name],
  };
}

export function selectSeatColour(
  seatColours: readonly PlayerColour[],
  seat: SeatIndex,
): PlayerColour {
  return seatColours[seat] ?? PLAYER_COLOURS[seat % PLAYER_COLOURS.length] ?? 'red';
}

export function readPaintName(colour: PlayerColour): PaintName {
  return PAINT_OF_PLAYER_COLOUR[colour];
}
