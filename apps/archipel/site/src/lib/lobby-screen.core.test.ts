import { PLAYER_COLOURS } from '@domain/game-settings.types';
import { describe, expect, it } from 'vitest';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import {
  canStartGame,
  countSeated,
  isInvitationShown,
  listColourOptions,
  listTakenColours,
  isViewerReady,
  projectLobbySeats,
  selectFreeColour,
  selectHostNickname,
  selectViewerSeat,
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
