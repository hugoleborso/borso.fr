import {
  type BotLevel,
  PLAYER_COLOURS,
  type PlayerColour,
  type SeatIndex,
} from '@domain/game-settings.types';
import { predictSeatColours } from '@domain/seat-colour.core';
import type { TableSeat } from '@domain/views/live-message.types';
import type { LobbyChange } from './api.client';
import type { GameCache } from './game-cache.core';

export type LobbySeatPresence = 'connected' | 'away' | 'bot' | 'open';

export interface LobbySeat {
  readonly seat: SeatIndex;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly botLevel: BotLevel | null;
  readonly presence: LobbySeatPresence;
  readonly isHost: boolean;
  readonly isOwn: boolean;
  readonly isReady: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectViewerSeat(cache: GameCache): SeatIndex | null {
  return cache.view.viewer.kind === 'seat' ? cache.view.viewer.seat : null;
}

function readPresence(cache: GameCache, seat: SeatIndex): LobbySeatPresence {
  const seated = cache.table.find((entry) => entry.seat === seat);
  if (seated === undefined) return 'open';
  if (seated.kind === 'bot') return 'bot';
  return cache.connectedSeats.includes(seat) ? 'connected' : 'away';
}

export function projectLobbySeats(cache: GameCache): LobbySeat[] {
  const own = selectViewerSeat(cache);
  return Array.from({ length: cache.view.settings.seatCount }, (_, seat) => {
    const seated = cache.table.find((entry) => entry.seat === seat);
    return {
      seat,
      nickname: seated?.nickname ?? '',
      colour: seated?.colour ?? null,
      botLevel: seated?.bot?.level ?? null,
      presence: readPresence(cache, seat),
      isHost: seat === cache.hostSeat,
      isOwn: seat === own,
      isReady:
        seated !== undefined && (seated.bot !== null || seat === cache.hostSeat || seated.isReady),
    };
  });
}

export function isLeaveClosing(cache: GameCache): boolean {
  const own = selectViewerSeat(cache);
  const humans = cache.table.filter((entry) => entry.kind === 'human');
  return own !== null && humans.every((entry) => entry.seat === own);
}

export function countSeated(cache: GameCache): number {
  return cache.table.length;
}

export function canStartGame(cache: GameCache): boolean {
  return (
    selectViewerSeat(cache) === cache.hostSeat &&
    countSeated(cache) === cache.view.settings.seatCount
  );
}

export function selectHostNickname(cache: GameCache): string {
  return cache.table.find((entry) => entry.seat === cache.hostSeat)?.nickname ?? '';
}

export function listTakenColours(cache: GameCache): PlayerColour[] {
  return cache.table.map((entry) => entry.colour);
}

export function predictRobotSheetColours(
  table: readonly TableSeat[],
  seatCount: number,
): ReadonlyMap<SeatIndex, PlayerColour> {
  return predictSeatColours(
    seatCount,
    table.filter((entry) => entry.kind === 'human'),
  );
}

export function selectFreeColour(
  taken: readonly PlayerColour[],
  all: readonly PlayerColour[],
): PlayerColour | null {
  return all.find((colour) => !taken.includes(colour)) ?? null;
}

export interface ColourOption {
  readonly colour: PlayerColour;
  readonly isChosen: boolean;
  readonly isTaken: boolean;
}

export function listColourOptions(
  chosen: PlayerColour | null,
  taken: readonly PlayerColour[],
): ColourOption[] {
  return PLAYER_COLOURS.map((colour) => {
    const isChosen = colour === chosen;
    return { colour, isChosen, isTaken: taken.includes(colour) && !isChosen };
  });
}

export function isViewerReady(cache: GameCache): boolean {
  const own = selectViewerSeat(cache);
  return cache.table.some((entry) => entry.seat === own && entry.isReady);
}

export function isInvitationShown(token: string | null, hasAnsweredInvitation: boolean): boolean {
  return token === null && !hasAnsweredInvitation;
}

export function isTableFull(cache: GameCache): boolean {
  return countSeated(cache) >= cache.view.settings.seatCount;
}

export type LobbySeatMark = 'ready' | 'waiting';

export function selectLobbySeatMark(
  presence: LobbySeatPresence,
  isReady: boolean,
): LobbySeatMark | null {
  if (presence === 'open') return null;
  return isReady && presence !== 'away' ? 'ready' : 'waiting';
}

export interface LobbyScreenFacts {
  readonly change: {
    readonly isError: boolean;
    readonly variables: LobbyChange | undefined;
  };
  readonly hasStartFailed: boolean;
  readonly hasLeaveFailed: boolean;
  readonly isColourOpen: boolean;
  readonly areBotsOpen: boolean;
  readonly isConfirmingLeave: boolean;
}

export interface LobbyScreenView {
  readonly isColourFailureShown: boolean;
  readonly isBotsFailureShown: boolean;
  readonly isLobbyFailureShown: boolean;
  readonly isLeaveClosing: boolean;
  readonly isLeaveQuestionOutdated: boolean;
}

export function describeLobbyScreen(cache: GameCache, facts: LobbyScreenFacts): LobbyScreenView {
  const { isError, variables } = facts.change;
  const isColourFailureShown = isError && facts.isColourOpen && variables?.colour !== undefined;
  const isBotsFailureShown = isError && facts.areBotsOpen && variables?.bots !== undefined;
  const isChangeFailureLeft = isError && !isColourFailureShown && !isBotsFailureShown;
  const isClosing = isLeaveClosing(cache);
  return {
    isColourFailureShown,
    isBotsFailureShown,
    isLobbyFailureShown: facts.hasStartFailed || isChangeFailureLeft || facts.hasLeaveFailed,
    isLeaveClosing: isClosing,
    isLeaveQuestionOutdated: facts.isConfirmingLeave && !isClosing,
  };
}
