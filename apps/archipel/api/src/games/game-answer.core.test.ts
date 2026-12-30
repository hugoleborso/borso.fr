import { buildLogView } from '@domain/views/record-view.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import {
  makeLobby,
  makeMainPhase,
  makeRecord,
  withDevelopmentCards,
} from '@domain/rules/game-fixture.test-utils';
import { reduceAll } from '@domain/reduce.core';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import { describe, expect, it } from 'vitest';
import {
  ANSWER_ACCEPTED,
  ANSWER_REFUSED,
  buildGameAnswer,
  buildRoster,
  buildTable,
  describeGameFacts,
  findOpenSeat,
  listHumanSeats,
  refuseBotSeats,
  refuseColour,
  refuseSeatCount,
  restoreState,
  selectAnswerStatus,
  type StoredSeat,
  withRefusal,
  type LobbyChangeRequest,
  refuseLobbyChange,
} from './game-answer.core';

const ABSENCE: AbsenceSummary = {
  reason: 'absent',
  turns: 0,
  dice: null,
  received: {},
  stolen: {},
  built: [],
  points: { before: 2, after: 2 },
};

const HOST: StoredSeat = {
  seatIndex: 0,
  kind: 'human',
  nickname: 'Ada',
  colour: 'red',
  botLevel: null,
  botStyle: null,
  readyAt: null,
};
const BOT: StoredSeat = {
  seatIndex: 2,
  kind: 'bot',
  nickname: '',
  colour: 'blue',
  botLevel: 'expert',
  botStyle: 'builder',
  readyAt: null,
};
const GUEST: StoredSeat = {
  ...HOST,
  seatIndex: 1,
  nickname: 'Bob',
  colour: 'orange',
  readyAt: new Date('2026-12-21T10:00:00.000Z'),
};

// @FollowsBlueprint test-pure-unit
describe('buildTable', () => {
  it('shows each seat with its bot profile only when both level and style are stored', () => {
    expect(buildTable([HOST, BOT, { ...BOT, seatIndex: 3, botStyle: null }])).toStrictEqual([
      { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', bot: null, isReady: false },
      {
        seat: 2,
        kind: 'bot',
        nickname: '',
        colour: 'blue',
        bot: { level: 'expert', style: 'builder' },
        isReady: false,
      },
      { seat: 3, kind: 'bot', nickname: '', colour: 'blue', bot: null, isReady: false },
    ]);
    expect(buildTable([{ ...BOT, botLevel: null }])[0]?.bot).toBeNull();
  });

  it('marks a seat ready once its player said so in the lobby', () => {
    expect(buildTable([GUEST])[0]?.isReady).toBe(true);
  });
});

describe('buildRoster', () => {
  it('seats a human controller or the bot profile of each table seat, in seat order', () => {
    expect(buildRoster(buildTable([BOT, HOST, GUEST]), 3)).toStrictEqual([
      { kind: 'human' },
      { kind: 'human' },
      { kind: 'bot', profile: { level: 'expert', style: 'builder' } },
    ]);
  });

  it('stops at the first empty seat, so a table with a gap is too short to start', () => {
    expect(buildRoster(buildTable([HOST, BOT]), 3)).toStrictEqual([{ kind: 'human' }]);
  });

  it('leaves out the seats past the seat count', () => {
    expect(buildRoster(buildTable([HOST, GUEST, BOT]), 2)).toStrictEqual([
      { kind: 'human' },
      { kind: 'human' },
    ]);
  });
});

describe('buildGameAnswer', () => {
  it('answers with the view and the log of the viewer only', () => {
    const state = withDevelopmentCards(makeMainPhase(), 1, { knight: 1 });
    const records = [
      makeRecord(
        makeLobby(),
        { kind: 'seat', seat: 1 },
        { type: 'buy-development-card' },
        {
          developmentCard: 'knight',
        },
      ),
    ];
    const viewer = { kind: 'seat', seat: 0 } as const;
    expect(
      buildGameAnswer({
        code: 'ABCDE',
        status: 'live',
        hostSeat: 0,
        rematchCode: 'FGHIJ',
        groupId: 'group-1',
        seats: [HOST],
        state,
        records,
        absence: ABSENCE,
        viewer,
        connectedSeats: [0],
      }),
    ).toStrictEqual({
      code: 'ABCDE',
      status: 'live',
      hostSeat: 0,
      rematchCode: 'FGHIJ',
      groupId: 'group-1',
      table: buildTable([HOST]),
      view: buildSeatView(state, viewer, [0]),
      log: buildLogView(records, viewer),
      absence: ABSENCE,
    });
  });
});

describe('findOpenSeat', () => {
  it('finds the lowest seat nobody holds below the seat count', () => {
    expect(findOpenSeat([HOST, BOT], 4)).toBe(1);
    expect(findOpenSeat([HOST, GUEST], 3)).toBe(2);
    expect(findOpenSeat([HOST, GUEST], 2)).toBeNull();
  });
});

describe('listHumanSeats', () => {
  it('lists the seats held by humans', () => {
    expect(listHumanSeats([HOST, BOT, GUEST])).toStrictEqual([0, 1]);
  });
});

describe('refuseBotSeats', () => {
  const bot = { level: 'beginner', style: 'merchant' } as const;

  it('accepts bots on distinct seats humans leave open', () => {
    expect(
      refuseBotSeats(
        [
          { ...bot, seat: 1 },
          { ...bot, seat: 2 },
        ],
        [0],
        3,
      ),
    ).toBeNull();
  });

  it('refuses two bots on one seat', () => {
    expect(
      refuseBotSeats(
        [
          { ...bot, seat: 1 },
          { ...bot, seat: 1 },
        ],
        [0],
        3,
      ),
    ).toBe('seat-not-open');
  });

  it('refuses a bot on a human seat or past the seat count', () => {
    expect(refuseBotSeats([{ ...bot, seat: 0 }], [0], 3)).toBe('seat-not-open');
    expect(refuseBotSeats([{ ...bot, seat: 3 }], [0], 3)).toBe('seat-not-open');
    expect(refuseBotSeats([{ ...bot, seat: 2 }], [0], 3)).toBeNull();
    expect(
      refuseBotSeats(
        [
          { ...bot, seat: 2 },
          { ...bot, seat: 0 },
        ],
        [0],
        3,
      ),
    ).toBe('seat-not-open');
  });
});

describe('refuseSeatCount', () => {
  it('refuses a seat count that would leave a human outside the table', () => {
    expect(refuseSeatCount([HOST, GUEST], 1, true)).toBe('seat-not-open');
    expect(refuseSeatCount([HOST, GUEST], 2, false)).toBeNull();
  });

  it('refuses one that would leave a kept bot outside, not a bot being replaced', () => {
    expect(refuseSeatCount([HOST, BOT], 2, false)).toBe('seat-not-open');
    expect(refuseSeatCount([HOST, BOT], 2, true)).toBeNull();
    expect(refuseSeatCount([HOST, BOT], 3, false)).toBeNull();
  });
});

describe('refuseColour', () => {
  it('refuses a colour another seat wears, not the one the seat already wears', () => {
    expect(refuseColour([HOST, GUEST], 1, 'red')).toBe('colour-taken');
    expect(refuseColour([HOST, GUEST], 1, 'orange')).toBeNull();
    expect(refuseColour([HOST, GUEST], 1, 'green')).toBeNull();
  });
});

describe('withRefusal and selectAnswerStatus', () => {
  const answer = buildGameAnswer({
    code: 'ABCDE',
    status: 'lobby',
    hostSeat: 0,
    rematchCode: null,
    groupId: null,
    seats: [HOST],
    state: makeLobby(),
    records: [],
    absence: null,
    viewer: { kind: 'spectator' },
    connectedSeats: [],
  });

  it('answers 200 with no refusal', () => {
    expect(withRefusal(answer, null)).toBe(answer);
    expect(selectAnswerStatus(answer)).toBe(ANSWER_ACCEPTED);
    expect(ANSWER_ACCEPTED).toBe(200);
  });

  it('answers 409 with the refusal beside the current view', () => {
    const refused = withRefusal(answer, 'not-your-turn');
    expect(refused).toStrictEqual({ ...answer, refused: 'not-your-turn' });
    expect(selectAnswerStatus(refused)).toBe(ANSWER_REFUSED);
    expect(ANSWER_REFUSED).toBe(409);
  });
});

describe('restoreState', () => {
  const lobby = makeLobby();
  const roster = Array.from({ length: lobby.settings.seatCount }, () => ({
    kind: 'human' as const,
  }));
  const record = makeRecord(
    lobby,
    { kind: 'clock' },
    { type: 'game-started', roster },
    {
      firstSeat: 1,
    },
  );
  const reduced = reduceAll(lobby, [record]);
  const game = {
    code: 'ABCDE',
    status: 'live',
    revision: 1,
    snapshot: JSON.stringify(reduced),
    hostSeat: 0,
    settings: lobby.settings,
    rematchCode: null,
    groupId: null,
  } as const;

  it('reads the stored snapshot when it is at the revision of the game, without the log', () => {
    expect(restoreState(game, [])).toStrictEqual(reduced);
  });

  it('reduces the log when the snapshot is at another revision', () => {
    expect(restoreState({ ...game, snapshot: JSON.stringify(lobby) }, [record])).toStrictEqual(
      reduced,
    );
  });
});

describe('describeGameFacts', () => {
  it('names the game by its map seed, never by the code that opens it', () => {
    const { settings } = makeLobby();
    const facts = describeGameFacts({
      code: 'ABCD',
      status: 'lobby',
      revision: 3,
      snapshot: '{}',
      hostSeat: 0,
      settings,
      rematchCode: 'WXYZ',
      groupId: 'group-1',
    });

    expect(facts).toStrictEqual({
      'game.map_seed': settings.mapSeed,
      'game.revision': 3,
      'game.status': 'lobby',
      'game.mode': settings.mode,
      'game.seat_count': settings.seatCount,
      'game.group_id': 'group-1',
    });
    expect(JSON.stringify(facts)).not.toMatch(/ABCD|WXYZ/u);
  });
});

const BOT_CHOICE = { seat: 3, level: 'beginner', style: 'merchant' } as const;

function change(overrides: Partial<LobbyChangeRequest> = {}): LobbyChangeRequest {
  return {
    seat: 0,
    hostSeat: 0,
    seats: [HOST, GUEST, BOT],
    seatCount: 4,
    changesSettings: false,
    bots: undefined,
    colour: undefined,
    ...overrides,
  };
}

describe('refuseLobbyChange', () => {
  it('accepts a change that asks for nothing refused', () => {
    expect(refuseLobbyChange(change())).toBeNull();
    expect(refuseLobbyChange(change({ changesSettings: true, bots: [BOT_CHOICE] }))).toBeNull();
    expect(refuseLobbyChange(change({ seat: 1, colour: 'green' }))).toBeNull();
  });

  it('keeps the settings and the bots to the host, before any other refusal', () => {
    expect(refuseLobbyChange(change({ seat: 1, changesSettings: true }))).toBe('not-host');
    expect(refuseLobbyChange(change({ seat: 1, bots: [] }))).toBe('not-host');
    expect(refuseLobbyChange(change({ seat: 1, bots: [], seatCount: 1, colour: 'red' }))).toBe(
      'not-host',
    );
  });

  it('refuses a table too small for a kept bot, not for one being replaced', () => {
    expect(refuseLobbyChange(change({ changesSettings: true, seatCount: 2 }))).toBe(
      'seat-not-open',
    );
    expect(refuseLobbyChange(change({ seatCount: 2, bots: [] }))).toBeNull();
  });

  it('refuses a bot on the seat of a human', () => {
    expect(refuseLobbyChange(change({ bots: [{ ...BOT_CHOICE, seat: 1 }] }))).toBe('seat-not-open');
  });

  it('refuses a colour another seat wears, after a seat that is not open', () => {
    expect(refuseLobbyChange(change({ seat: 1, colour: 'red' }))).toBe('colour-taken');
    expect(refuseLobbyChange(change({ seatCount: 1, colour: 'blue' }))).toBe('seat-not-open');
  });
});
