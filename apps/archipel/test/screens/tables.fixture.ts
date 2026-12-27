import type { SeatIndex } from '@domain/game-settings.types';
import type { GameState, GameStatus } from '@domain/game-state.types';
import type { AbsenceSummary, LiveMessage, TableSeat } from '@domain/views/live-message.types';
import { BUILT_PIECES } from '@domain/views/live-message.types';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { GameAnswer } from '@site/lib/api.client';
import { TABLE_COLOURS } from '../../browser/browser-table.test-utils';
import { playedGame, type TableState } from './states.fixture';

export const CODE = 'KX7PQ';

const NICKNAMES = [
  'Camille',
  'Maximilienne-Alexandrine',
  'Inès',
  'Jean-Christophe',
  'Robot confirmé',
  'Léa',
];
const BOT_SEAT = 4;

export function seatsOf(count: number): TableSeat[] {
  return Array.from({ length: count }, (_, seat) => ({
    seat,
    kind: seat === BOT_SEAT ? 'bot' : 'human',
    nickname: NICKNAMES[seat] ?? '',
    colour: TABLE_COLOURS[seat] ?? 'red',
    bot: seat === BOT_SEAT ? { level: 'solid', style: 'builder' } : null,
    isReady: seat !== 1,
  }));
}

interface AnswerOptions {
  readonly status?: GameStatus;
  readonly seated?: number;
  readonly hostSeat?: SeatIndex;
  readonly groupId?: string | null;
}

export function answerOf(
  state: GameState,
  seat: SeatIndex,
  { status = 'live', seated, hostSeat = 0, groupId = null }: AnswerOptions = {},
): GameAnswer {
  const connected = state.seats.map((each) => each.seat);
  const viewer = seat < 0 ? ({ kind: 'spectator' } as const) : ({ kind: 'seat', seat } as const);
  const { records } = playedGame(state.settings.seatCount);
  return {
    code: CODE,
    status,
    hostSeat,
    rematchCode: null,
    absence: null,
    groupId,
    table: seatsOf(seated ?? state.settings.seatCount),
    view: buildSeatView(state, viewer, connected),
    log: [...records],
  };
}

export function answerTable({ state, seat }: TableState): GameAnswer {
  return answerOf(state, seat);
}

const EVERY_CARD = {
  wood: 12,
  brick: 11,
  wheat: 10,
  wool: 14,
  ore: 9,
  paper: 8,
  cloth: 7,
  coin: 13,
};

export const ABSENCE_OF_A_TURN: AbsenceSummary = {
  reason: 'turn-timer',
  turns: 1,
  dice: [6, 6],
  received: EVERY_CARD,
  stolen: {},
  built: [],
  points: { before: 9, after: 9 },
};

export const ABSENCE_OF_MANY_TURNS: AbsenceSummary = {
  reason: 'absent',
  turns: 12,
  dice: null,
  received: EVERY_CARD,
  stolen: EVERY_CARD,
  built: BUILT_PIECES.map((piece) => ({ piece, count: 12 })),
  points: { before: 9, after: 17 },
};

const EVERY_SEAT: readonly SeatIndex[] = [0, 1, 2, 3, 4, 5];

export function greet(): readonly LiveMessage[] {
  return [
    {
      kind: 'presence',
      connectedSeats: EVERY_SEAT,
      absences: [],
      hostSeat: 0,
      spectatorCount: 12,
    },
  ];
}
