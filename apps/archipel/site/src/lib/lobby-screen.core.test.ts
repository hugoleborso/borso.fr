import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import {
  canStartGame,
  countSeated,
  isInvitationShown,
  isLeaveClosing,
  listColourOptions,
  listTakenColours,
  predictRobotSheetColours,
  isViewerReady,
  projectLobbySeats,
  selectFreeColour,
  selectHostNickname,
  selectViewerSeat,
  describeLobbyScreen,
  isTableFull,
  type LobbyScreenFacts,
  selectLobbySeatMark,
} from './lobby-screen.core';

const LOBBY = makeFixtureCache({
  status: 'lobby',
  table: FIXTURE_TABLE.slice(0, 3),
  connectedSeats: [0],
});

// @FollowsBlueprint test-pure-unit
describe('selectViewerSeat', () => {
  it('reads the seat of the viewer, none for a spectator', () => {
    expect(selectViewerSeat(LOBBY)).toBe(0);
    expect(
      selectViewerSeat({ ...LOBBY, view: makeFixtureView({}, { kind: 'spectator' }) }),
    ).toBeNull();
  });
});

describe('projectLobbySeats', () => {
  it('shows every seat of the table, open ones included', () => {
    expect(projectLobbySeats(LOBBY)).toEqual([
      {
        seat: 0,
        nickname: 'Camille',
        colour: 'red',
        botLevel: null,
        presence: 'connected',
        isHost: true,
        isOwn: true,
        isReady: true,
      },
      {
        seat: 1,
        nickname: 'Hugo',
        colour: 'blue',
        botLevel: null,
        presence: 'away',
        isHost: false,
        isOwn: false,
        isReady: true,
      },
      {
        seat: 2,
        nickname: '',
        colour: 'orange',
        botLevel: 'casual',
        presence: 'bot',
        isHost: false,
        isOwn: false,
        isReady: true,
      },
      {
        seat: 3,
        nickname: '',
        colour: null,
        botLevel: null,
        presence: 'open',
        isHost: false,
        isOwn: false,
        isReady: false,
      },
    ]);
  });

  it('marks a guest ready only once they said so, and the host and bots always', () => {
    const full = { ...LOBBY, table: FIXTURE_TABLE };
    expect(projectLobbySeats(full).map((seat) => seat.isReady)).toStrictEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe('isViewerReady', () => {
  it('reads the ready mark of the viewer seat, none for a spectator', () => {
    expect(isViewerReady(makeFixtureCache({ table: FIXTURE_TABLE }, 1))).toBe(true);
    expect(isViewerReady(makeFixtureCache({ table: FIXTURE_TABLE }, 3))).toBe(false);
    expect(isViewerReady({ ...LOBBY, view: makeFixtureView({}, { kind: 'spectator' }) })).toBe(
      false,
    );
  });
});

describe('canStartGame', () => {
  it('lets the host start a full table only', () => {
    expect(countSeated(LOBBY)).toBe(3);
    expect(canStartGame(LOBBY)).toBe(false);
    expect(canStartGame({ ...LOBBY, table: FIXTURE_TABLE })).toBe(true);
    expect(canStartGame(makeFixtureCache({ table: FIXTURE_TABLE }, 1))).toBe(false);
  });
});

describe('selectHostNickname', () => {
  it('reads the host nickname, empty before the host is seated', () => {
    expect(selectHostNickname(LOBBY)).toBe('Camille');
    expect(selectHostNickname({ ...LOBBY, table: [] })).toBe('');
  });
});

describe('colours', () => {
  it('lists the taken colours and the first free one', () => {
    expect(listTakenColours(LOBBY)).toEqual(['red', 'blue', 'orange']);
    expect(selectFreeColour(['red', 'blue'], PLAYER_COLOURS)).toBe('orange');
    expect(selectFreeColour(PLAYER_COLOURS, PLAYER_COLOURS)).toBeNull();
  });

  it('marks the chosen colour as free to keep', () => {
    const options = listColourOptions('red', ['red', 'blue']);
    expect(options.slice(0, 3)).toEqual([
      { colour: 'red', isChosen: true, isTaken: false },
      { colour: 'blue', isChosen: false, isTaken: true },
      { colour: 'orange', isChosen: false, isTaken: false },
    ]);
  });
});

describe('predictRobotSheetColours', () => {
  it('keeps the colour of each human and gives every other seat the colour the server will', () => {
    const colours = predictRobotSheetColours(FIXTURE_TABLE, 5);
    expect(colours.get(0)).toBe('red');
    expect(colours.get(1)).toBe('blue');
    expect(colours.get(2)).toBe('orange');
    expect(colours.get(3)).toBe('white');
    expect(colours.get(4)).toBe('green');
  });

  it('moves a robot off a colour a human picked, as the server does when it seats the robots again', () => {
    const table = FIXTURE_TABLE.slice(0, 2).map((entry) =>
      entry.seat === 1 ? { ...entry, colour: 'orange' as const } : entry,
    );
    const colours = predictRobotSheetColours(table, 4);
    expect(colours.get(2)).toBe('blue');
    expect(colours.get(3)).toBe('white');
  });

  it('ignores the colour a robot wears now, because the server seats every robot again', () => {
    const table = FIXTURE_TABLE.slice(0, 3).map((entry) => {
      if (entry.seat === 1) return { ...entry, colour: 'orange' as const };
      if (entry.seat === 2) return { ...entry, colour: 'green' as const };
      return entry;
    });
    expect(predictRobotSheetColours(table, 3).get(2)).toBe('blue');
  });
});

describe('selectHostNickname of another seat', () => {
  it('names the host wherever it sits', () => {
    expect(selectHostNickname(makeFixtureCache({ hostSeat: 1 }))).toBe('Hugo');
  });
});

describe('isInvitationShown', () => {
  it('shows the invitation until the visitor holds a seat or has asked to watch a full table', () => {
    expect(isInvitationShown(null, false)).toBe(true);
    expect(isInvitationShown(null, true)).toBe(false);
    expect(isInvitationShown('seat-token', false)).toBe(false);
  });
});

describe('isLeaveClosing', () => {
  it('reads that leaving closes the lobby for its last human only', () => {
    const alone = makeFixtureCache({
      status: 'lobby',
      table: FIXTURE_TABLE.slice(2, 3).concat(FIXTURE_TABLE.slice(0, 1)),
    });
    expect(isLeaveClosing(alone)).toBe(true);
    expect(isLeaveClosing(LOBBY)).toBe(false);
    expect(isLeaveClosing(makeFixtureCache({ status: 'lobby', table: FIXTURE_TABLE }, 1))).toBe(
      false,
    );
    expect(isLeaveClosing({ ...alone, view: makeFixtureView({}, { kind: 'spectator' }) })).toBe(
      false,
    );
    const spectator = makeFixtureView({}, { kind: 'spectator' });
    const robotsOnly = FIXTURE_TABLE.filter((entry) => entry.kind === 'bot');
    expect(isLeaveClosing({ ...alone, table: robotsOnly, view: spectator })).toBe(false);
  });
});

describe('isTableFull', () => {
  it('is full once every seat of the table is held', () => {
    const { view, table } = LOBBY;
    const withSeats = (seatCount: 2 | 3 | 4) => ({
      ...LOBBY,
      table: table.slice(0, 3),
      view: { ...view, settings: { ...view.settings, seatCount } },
    });
    expect([withSeats(4), withSeats(3), withSeats(2)].map(isTableFull)).toEqual([
      false,
      true,
      true,
    ]);
  });
});

describe('selectLobbySeatMark', () => {
  it.each([
    ['connected', 'ready', 'waiting'],
    ['bot', 'ready', 'waiting'],
    ['away', 'waiting', 'waiting'],
    ['open', null, null],
  ] as const)('marks a seat %s as %s when ready and %s when not', (presence, ready, unready) => {
    expect(selectLobbySeatMark(presence, true)).toBe(ready);
    expect(selectLobbySeatMark(presence, false)).toBe(unready);
  });
});

const CALM: LobbyScreenFacts = {
  change: { isError: false, variables: undefined },
  hasStartFailed: false,
  hasLeaveFailed: false,
  isColourOpen: false,
  areBotsOpen: false,
  isConfirmingLeave: false,
};

function isShown(change: Partial<LobbyScreenFacts>): boolean {
  return describeLobbyScreen(LOBBY, { ...CALM, ...change }).isLobbyFailureShown;
}

describe('describeLobbyScreen', () => {
  const COLOUR_FAILED = { isError: true, variables: { colour: 'red' } } as const;
  const BOTS_FAILED = { isError: true, variables: { bots: [] } };

  it('shows no failure while nothing failed', () => {
    const open = { ...CALM, isColourOpen: true, areBotsOpen: true };
    const change = { isError: false, variables: { colour: 'red' as const, bots: [] } };
    expect(describeLobbyScreen(LOBBY, { ...open, change })).toMatchObject({
      isColourFailureShown: false,
      isBotsFailureShown: false,
      isLobbyFailureShown: false,
    });
  });

  it('tells a failed colour in its sheet, or on the lobby once the sheet is closed', () => {
    const facts = { ...CALM, change: COLOUR_FAILED, areBotsOpen: true };
    expect(describeLobbyScreen(LOBBY, { ...facts, isColourOpen: true })).toMatchObject({
      isColourFailureShown: true,
      isBotsFailureShown: false,
      isLobbyFailureShown: false,
    });
    expect(describeLobbyScreen(LOBBY, facts)).toMatchObject({
      isColourFailureShown: false,
      isLobbyFailureShown: true,
    });
  });

  it('tells failed bots in their sheet, or on the lobby once the sheet is closed', () => {
    const facts = { ...CALM, change: BOTS_FAILED, isColourOpen: true };
    expect(describeLobbyScreen(LOBBY, { ...facts, areBotsOpen: true })).toMatchObject({
      isColourFailureShown: false,
      isBotsFailureShown: true,
      isLobbyFailureShown: false,
    });
    expect(describeLobbyScreen(LOBBY, facts)).toMatchObject({
      isBotsFailureShown: false,
      isLobbyFailureShown: true,
    });
  });

  it('tells a start or a leave that failed on the lobby', () => {
    expect(isShown({ hasStartFailed: true })).toBe(true);
    expect(isShown({ hasLeaveFailed: true })).toBe(true);
    expect(
      isShown({
        change: { isError: true, variables: undefined },
        isColourOpen: true,
        areBotsOpen: true,
      }),
    ).toBe(true);
  });

  it('drops the question about closing the lobby once another human sat down', () => {
    const alone = { ...LOBBY, table: LOBBY.table.slice(0, 1) };
    const asked = { ...CALM, isConfirmingLeave: true };
    expect(describeLobbyScreen(alone, asked)).toMatchObject({
      isLeaveClosing: true,
      isLeaveQuestionOutdated: false,
    });
    expect(describeLobbyScreen(LOBBY, asked)).toMatchObject({
      isLeaveClosing: false,
      isLeaveQuestionOutdated: true,
    });
    expect(describeLobbyScreen(LOBBY, CALM).isLeaveQuestionOutdated).toBe(false);
  });
});
