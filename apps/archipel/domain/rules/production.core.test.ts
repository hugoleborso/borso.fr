import { describe, expect, it } from 'vitest';
import { makeLobby, withBuilding } from './game-fixture.test-utils';
import { listHarvest, produceResources } from './production.core';

const BRICK_EIGHT_TILE = 5;
const BRICK_AND_WOOD_CORNER = 0;
const BRICK_AND_TWO_WOOD_CORNER = 1;
const WOOL_EIGHT_CORNER = 6;

// @FollowsBlueprint test-pure-unit
describe('produceResources', () => {
  it('gives one card per settlement and two per city beside each tile of the total', () => {
    const built = withBuilding(
      withBuilding(
        withBuilding(makeLobby(), 0, BRICK_AND_WOOD_CORNER),
        1,
        BRICK_AND_TWO_WOOD_CORNER,
        'city',
      ),
      2,
      WOOL_EIGHT_CORNER,
    );
    const produced = produceResources(built, 8);
    expect(produced.seats.map((current) => current.hand)).toEqual([
      { brick: 1 },
      { brick: 2 },
      { wool: 1 },
      {},
    ]);
    expect([produced.bank.brick, produced.bank.wool]).toEqual([16, 18]);
  });

  it('gives each tile of the total its own cards', () => {
    const produced = produceResources(withBuilding(makeLobby(), 0, BRICK_AND_TWO_WOOD_CORNER), 9);
    expect(produced.seats[0]?.hand).toEqual({ wood: 1 });
    const twoWoodThreeCorner = 23;
    const both = produceResources(withBuilding(makeLobby(), 0, twoWoodThreeCorner), 3);
    expect(both.seats[0]?.hand).toEqual({ wood: 2 });
  });

  it('gives nothing from the tile under the blocker', () => {
    const blocked = {
      ...withBuilding(makeLobby(), 0, BRICK_AND_WOOD_CORNER),
      blocker: BRICK_EIGHT_TILE,
    };
    expect(produceResources(blocked, 8).seats[0]?.hand).toEqual({});
  });

  it('gives a lone claimant what the bank has left of a short resource', () => {
    const short = {
      ...withBuilding(withBuilding(makeLobby(), 1, BRICK_AND_TWO_WOOD_CORNER, 'city'), 2, 30),
      bank: { brick: 1, wool: 5 },
    };
    expect(produceResources(short, 8).seats[1]?.hand).toEqual({ brick: 1 });
  });

  it('gives nobody a short resource two seats claim, and still gives the others', () => {
    const short = {
      ...withBuilding(
        withBuilding(
          withBuilding(makeLobby(), 0, BRICK_AND_WOOD_CORNER),
          1,
          BRICK_AND_TWO_WOOD_CORNER,
        ),
        2,
        WOOL_EIGHT_CORNER,
      ),
      bank: { brick: 1, wool: 5 },
    };
    const produced = produceResources(short, 8);
    expect(produced.seats.map((current) => current.hand)).toEqual([{}, {}, { wool: 1 }, {}]);
    expect(produced.bank).toEqual({ brick: 1, wool: 4 });
  });

  it('gives exactly what the bank holds when demand equals it', () => {
    const exact = {
      ...withBuilding(makeLobby(), 1, BRICK_AND_TWO_WOOD_CORNER, 'city'),
      bank: { brick: 2 },
    };
    expect(produceResources(exact, 8).seats[1]?.hand).toEqual({ brick: 2 });
  });

  it('gives two claimants their cards when the bank holds exactly what they claim', () => {
    const exact = {
      ...withBuilding(
        withBuilding(makeLobby(), 0, BRICK_AND_WOOD_CORNER),
        1,
        BRICK_AND_TWO_WOOD_CORNER,
      ),
      bank: { brick: 2 },
    };
    expect(produceResources(exact, 8).seats.map((current) => current.hand)).toEqual([
      { brick: 1 },
      { brick: 1 },
      {},
      {},
    ]);
  });
});

describe('listHarvest', () => {
  it('lists what each seat gets from a total, by seat, with every card of a seat together', () => {
    const built = withBuilding(
      withBuilding(withBuilding(makeLobby(), 2, WOOL_EIGHT_CORNER), 2, BRICK_AND_TWO_WOOD_CORNER),
      0,
      BRICK_AND_WOOD_CORNER,
    );
    expect(listHarvest(built, 8)).toEqual([
      { seat: 0, cards: { brick: 1 } },
      { seat: 2, cards: { brick: 1, wool: 1 } },
    ]);
    expect(listHarvest(built, 12)).toEqual([]);
  });

  it('gives a lone claimant nothing once the bank holds none of the card', () => {
    const empty = {
      ...withBuilding(makeLobby(), 1, BRICK_AND_TWO_WOOD_CORNER, 'city'),
      bank: { wool: 5 },
    };
    expect(listHarvest(empty, 8)).toEqual([]);
  });
});
