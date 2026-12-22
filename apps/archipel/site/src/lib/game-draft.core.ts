import type { BotSeatChoice, CreateGameBody, LobbyChange, LobbySettings } from './api.client';
import {
  BOT_STYLES,
  type BotLevel,
  type BotStyle,
  type Expansion,
  type GameSettings,
  POINT_TARGET_BOUNDS,
  RUSH_CLOCK_BOUNDS,
  SEAT_COUNT_BOUNDS,
  type SeatCount,
} from '@domain/game-settings.types';
import { requireAt } from '@domain/board/board-graph.core';
import type { TableSeat } from '@domain/views/live-message.types';

export type SeatDraft =
  | { readonly kind: 'open' }
  | { readonly kind: 'bot'; readonly level: BotLevel; readonly style: BotStyle };

export interface GameDraft {
  readonly settings: LobbySettings;
  readonly guestSeats: readonly SeatDraft[];
}

export const RUSH_CLOCK_STEP_SECONDS = 5;
const ONE_MINUTE = 60;
const TWO_MINUTES = 120;
const THREE_MINUTES = 180;
const FIVE_MINUTES = 300;
export const TURN_TIMER_CHOICES = [
  null,
  ONE_MINUTE,
  TWO_MINUTES,
  THREE_MINUTES,
  FIVE_MINUTES,
] as const;
export const CLASSIC_POINT_TARGET = 10;
export const CITIES_POINT_TARGET = 13;
export const DEFAULT_BOT_LEVEL: BotLevel = 'casual';
export const DEFAULT_BOT_STYLE: BotStyle = 'merchant';
const HOST_SEATS = 1;
const DEFAULT_SEAT_COUNT: SeatCount = 4;
const DEFAULT_RUSH_CLOCK_SECONDS = 30;

const OPEN_SEAT: SeatDraft = { kind: 'open' };

export const DEFAULT_DRAFT: GameDraft = {
  settings: {
    mode: 'classic',
    expansions: [],
    dice: 'random',
    mapLayout: 'standard',
    pointTarget: CLASSIC_POINT_TARGET,
    friendlyBlocker: false,
    rushClockSeconds: DEFAULT_RUSH_CLOCK_SECONDS,
    turnTimerSeconds: null,
    seatCount: DEFAULT_SEAT_COUNT,
  },
  guestSeats: [OPEN_SEAT, OPEN_SEAT, OPEN_SEAT],
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

// eslint-disable-next-line no-magic-numbers -- the values of the domain SeatCount union, which the type checks one by one
const SEAT_COUNTS: readonly SeatCount[] = [2, 3, 4, 5, 6];

function toSeatCount(count: number): SeatCount {
  return SEAT_COUNTS.find((candidate) => candidate === count) ?? DEFAULT_SEAT_COUNT;
}

function defaultPointTarget(expansions: readonly Expansion[]): number {
  return expansions.includes('cities') ? CITIES_POINT_TARGET : CLASSIC_POINT_TARGET;
}

// @FollowsBlueprint core-client-state-machine
export function changeSettings(draft: GameDraft, change: Partial<LobbySettings>): GameDraft {
  return { ...draft, settings: { ...draft.settings, ...change } };
}

export function toggleExpansion(settings: LobbySettings, expansion: Expansion): LobbySettings {
  const expansions = settings.expansions.includes(expansion)
    ? settings.expansions.filter((current) => current !== expansion)
    : [...settings.expansions, expansion];
  const isDefaultTargetKept = settings.pointTarget === defaultPointTarget(settings.expansions);
  return {
    ...settings,
    expansions,
    pointTarget: isDefaultTargetKept ? defaultPointTarget(expansions) : settings.pointTarget,
  };
}

export function stepPointTarget(settings: LobbySettings, step: number): LobbySettings {
  return {
    ...settings,
    pointTarget: clamp(
      settings.pointTarget + step,
      POINT_TARGET_BOUNDS.minimum,
      POINT_TARGET_BOUNDS.maximum,
    ),
  };
}

export function stepRushClock(settings: LobbySettings, direction: number): LobbySettings {
  return {
    ...settings,
    rushClockSeconds: clamp(
      settings.rushClockSeconds + direction * RUSH_CLOCK_STEP_SECONDS,
      RUSH_CLOCK_BOUNDS.minimum,
      RUSH_CLOCK_BOUNDS.maximum,
    ),
  };
}

export function stepTurnTimer(settings: LobbySettings, direction: number): LobbySettings {
  const index = TURN_TIMER_CHOICES.findIndex((choice) => choice === settings.turnTimerSeconds);
  const next = clamp(index + direction, 0, TURN_TIMER_CHOICES.length - 1);
  return { ...settings, turnTimerSeconds: requireAt(TURN_TIMER_CHOICES, next) };
}

function withGuestSeats(draft: GameDraft, guestSeats: readonly SeatDraft[]): GameDraft {
  return {
    guestSeats,
    settings: { ...draft.settings, seatCount: toSeatCount(guestSeats.length + HOST_SEATS) },
  };
}

export function canAddSeat(draft: GameDraft): boolean {
  return draft.guestSeats.length + HOST_SEATS < SEAT_COUNT_BOUNDS.maximum;
}

export function hasBotSeat(draft: GameDraft): boolean {
  return draft.guestSeats.some((seat) => seat.kind === 'bot');
}

export function canRemoveSeat(draft: GameDraft): boolean {
  return draft.guestSeats.length + HOST_SEATS > SEAT_COUNT_BOUNDS.minimum;
}

export function addSeat(draft: GameDraft): GameDraft {
  return canAddSeat(draft) ? withGuestSeats(draft, [...draft.guestSeats, OPEN_SEAT]) : draft;
}

export function shuffleGuestSeats(
  draft: GameDraft,
  pickIndex: (count: number) => number,
): GameDraft {
  const pool = [...draft.guestSeats];
  const shuffled: SeatDraft[] = [];
  while (pool.length > 0) shuffled.push(...pool.splice(pickIndex(pool.length), 1));
  return withGuestSeats(draft, shuffled);
}

export function removeSeat(draft: GameDraft, index: number): GameDraft {
  return canRemoveSeat(draft)
    ? withGuestSeats(
        draft,
        draft.guestSeats.filter((_, current) => current !== index),
      )
    : draft;
}

function replaceSeat(draft: GameDraft, index: number, seat: SeatDraft): GameDraft {
  return withGuestSeats(
    draft,
    draft.guestSeats.map((current, position) => (position === index ? seat : current)),
  );
}

export function toggleBot(draft: GameDraft, index: number): GameDraft {
  const seat = draft.guestSeats[index];
  if (seat === undefined) return draft;
  return replaceSeat(
    draft,
    index,
    seat.kind === 'bot'
      ? OPEN_SEAT
      : { kind: 'bot', level: DEFAULT_BOT_LEVEL, style: DEFAULT_BOT_STYLE },
  );
}

export function chooseBotLevel(draft: GameDraft, index: number, level: BotLevel): GameDraft {
  const seat = draft.guestSeats[index];
  if (seat === undefined) return draft;
  return replaceSeat(draft, index, {
    kind: 'bot',
    level,
    style: seat.kind === 'bot' ? seat.style : DEFAULT_BOT_STYLE,
  });
}

export function cycleBotStyle(style: BotStyle): BotStyle {
  const index = BOT_STYLES.indexOf(style);
  return requireAt(BOT_STYLES, (index + 1) % BOT_STYLES.length);
}

export function changeBotStyle(draft: GameDraft, index: number): GameDraft {
  const seat = draft.guestSeats[index];
  if (seat?.kind !== 'bot') return draft;
  return replaceSeat(draft, index, { ...seat, style: cycleBotStyle(seat.style) });
}

export function listBotSeats(guestSeats: readonly SeatDraft[]): BotSeatChoice[] {
  return guestSeats.flatMap((seat, index) =>
    seat.kind === 'bot' ? [{ seat: index + HOST_SEATS, level: seat.level, style: seat.style }] : [],
  );
}

export function composeCreateBody(draft: GameDraft, nickname: string): CreateGameBody {
  return {
    nickname: nickname.trim(),
    settings: draft.settings,
    bots: listBotSeats(draft.guestSeats),
  };
}

export function canOpenLobby(nickname: string): boolean {
  return nickname.trim().length > 0;
}

export const SOLO_BOT_LEVEL: BotLevel = 'casual';
const SOLO_SEAT_COUNT: SeatCount = 4;

export function composeSoloBody(nickname: string): CreateGameBody {
  const bot: SeatDraft = { kind: 'bot', level: SOLO_BOT_LEVEL, style: DEFAULT_BOT_STYLE };
  const seats = Array.from({ length: SOLO_SEAT_COUNT - HOST_SEATS }, () => bot);
  return composeCreateBody(
    { settings: { ...DEFAULT_DRAFT.settings, seatCount: SOLO_SEAT_COUNT }, guestSeats: seats },
    nickname,
  );
}

export function readLobbySettings(settings: GameSettings): LobbySettings {
  const { mapSeed: _mapSeed, ...lobby } = settings;
  return { ...lobby, expansions: [...lobby.expansions] };
}

export function draftFromLobby(settings: GameSettings, table: readonly TableSeat[]): GameDraft {
  const guestSeats = Array.from(
    { length: settings.seatCount - HOST_SEATS },
    (_, index): SeatDraft => {
      const bot = table.find((seated) => seated.seat === index + HOST_SEATS)?.bot ?? null;
      return bot === null ? OPEN_SEAT : { kind: 'bot', level: bot.level, style: bot.style };
    },
  );
  return { settings: readLobbySettings(settings), guestSeats };
}

export function listHumanGuestIndexes(table: readonly TableSeat[]): number[] {
  return table
    .filter((seated) => seated.kind === 'human' && seated.seat >= HOST_SEATS)
    .map((seated) => seated.seat - HOST_SEATS);
}

export function canRemoveLobbySeat(
  draft: GameDraft,
  index: number,
  humanIndexes: readonly number[],
): boolean {
  return (
    canRemoveSeat(draft) && index === draft.guestSeats.length - 1 && !humanIndexes.includes(index)
  );
}

export function composeLobbyChange(draft: GameDraft): LobbyChange {
  return { settings: draft.settings, bots: listBotSeats(draft.guestSeats) };
}

export function readBotLevel(seat: SeatDraft): BotLevel | null {
  return seat.kind === 'bot' ? seat.level : null;
}

export function readBotStyle(seat: SeatDraft): BotStyle | null {
  return seat.kind === 'bot' ? seat.style : null;
}
