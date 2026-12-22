import { describe, expect, it } from 'vitest';
import { readTerrain } from '../board/coast.core';
import { requireTile } from '../board/board-graph.core';
import { EVERY_DICE_PAIR } from './dice.core';
import { DEVELOPMENT_DECKS } from './development-card.core';
import { makeLobby, makeSettings } from './game-fixture.test-utils';
import { BANK_CARDS_PER_RESOURCE, createInitialState, STARTING_SUPPLY } from './initial-state.core';

// @FollowsBlueprint test-pure-unit
describe('createInitialState', () => {
  it('opens a lobby with the blocker on the desert and an empty table', () => {
    const lobby = makeLobby();
    expect([
      lobby.revision,
      lobby.phase,
      lobby.blocker,
      readTerrain(requireTile(lobby.board, lobby.blocker).face),
    ]).toEqual([0, 'lobby', 16, 'desert']);
    expect([
      lobby.buildings,
      lobby.roads,
      lobby.setup,
      lobby.turn,
      lobby.winner,
      lobby.diceHistory,
    ]).toEqual([[], [], null, null, null, []]);
    expect([lobby.trades, lobby.pending, lobby.deadlines, lobby.awards]).toEqual([
      [],
      [],
      [],
      { longestRoad: null, largestArmy: null },
    ]);
    expect([lobby.rush, lobby.sea, lobby.cities]).toEqual([null, null, null]);
  });

  it('gives every seat the starting supply, no cards and no ships', () => {
    const lobby = makeLobby({ seatCount: 3 });
    expect(lobby.seats).toEqual(
      [0, 1, 2].map((seat) => ({
        seat,
        controller: { kind: 'human' },
        hand: {},
        developmentCards: {},
        playedKnights: 0,
        supply: { settlements: 5, cities: 4, roads: 15, ships: 0 },
        freeRoads: 0,
        thisTurn: {
          hasPlayedDevelopmentCard: false,
          developmentCardsBought: {},
          hasMovedShip: false,
          shipsPlaced: [],
        },
      })),
    );
    expect(STARTING_SUPPLY.ships).toBe(15);
  });

  it('gives ships only with the sea expansion', () => {
    expect(makeLobby({ expansions: ['sea'] }).seats[0]?.supply.ships).toBe(15);
  });

  it('fills the bank and the deck for the map size', () => {
    const base = makeLobby();
    expect([base.bank, base.decks]).toEqual([
      { wood: 19, brick: 19, wheat: 19, wool: 19, ore: 19 },
      { developmentCards: DEVELOPMENT_DECKS.base, balancedDice: null },
    ]);
    const large = createInitialState(makeSettings({ seatCount: 5, dice: 'balanced' }));
    expect([large.bank.ore, large.decks]).toEqual([
      BANK_CARDS_PER_RESOURCE.large,
      { developmentCards: DEVELOPMENT_DECKS.large, balancedDice: EVERY_DICE_PAIR },
    ]);
    expect(BANK_CARDS_PER_RESOURCE.base).toBe(19);
  });

  it('keeps the settings it was made from', () => {
    const settings = makeSettings({ pointTarget: 12 });
    expect(createInitialState(settings).settings).toBe(settings);
  });
});
