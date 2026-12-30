import type { HandCardCounts } from '@domain/board/board.types';
import { createInitialState } from '@domain/rules/initial-state.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import {
  type BoardFixtureName,
  makeFixtureSettings,
  startFixtureGame,
} from '@site/components/organisms/board-fixtures.core';
import { describe, expect, it } from 'vitest';
import { listBuildChoices, projectBuildRows, projectBuildTiles } from './build-choices.core';
import { makeFixtureView } from './game-cache.test-utils';
import { projectPrice } from './missing-cards.core';

const TURN = { seat: 0, number: 5, hasRolled: true, buildWindow: null };

function makeExpansionView(name: BoardFixtureName, change: Partial<SeatView> = {}): SeatView {
  const started = startFixtureGame(createInitialState(makeFixtureSettings(name)));
  return { ...buildSeatView(started, { kind: 'seat', seat: 0 }), ...change };
}

function withHand(view: SeatView, hand: HandCardCounts): SeatView {
  return { ...view, ownHand: view.ownHand === null ? null : { ...view.ownHand, hand } };
}

// @FollowsBlueprint test-pure-unit
describe('listBuildChoices', () => {
  it('offers the development card in a classic game', () => {
    expect(listBuildChoices(makeFixtureView())).toStrictEqual([
      'road',
      'settlement',
      'city',
      'development-card',
    ]);
  });

  it('adds the ship at sea and swaps the development card for walls and defenders in cities', () => {
    expect(listBuildChoices(makeExpansionView('base-sea'))).toStrictEqual([
      'road',
      'ship',
      'settlement',
      'city',
      'development-card',
    ]);
    expect(listBuildChoices(makeExpansionView('cities'))).toStrictEqual([
      'road',
      'settlement',
      'city',
      'city-wall',
      'defender',
    ]);
  });
});

describe('projectBuildTiles', () => {
  it('offers the purchases the server lists, with what is left', () => {
    const view = makeFixtureView({
      phase: 'main',
      setup: null,
      turn: TURN,
      legalActions: [{ type: 'buy-development-card' }],
    });
    const tiles = projectBuildTiles(view);
    expect(tiles.map((tile) => [tile.choice, tile.concept, tile.isAvailable])).toStrictEqual([
      ['road', 'action.place-road', false],
      ['settlement', 'action.place-settlement', false],
      ['city', 'action.place-city', false],
      ['development-card', 'action.buy-development-card', true],
    ]);
    const supply = view.seats[0]?.supply;
    expect(tiles.map((tile) => tile.left)).toStrictEqual([
      supply?.roads,
      supply?.settlements,
      supply?.cities,
      view.deckCounts.developmentCards,
    ]);
  });

  it('prices each piece against the own hand', () => {
    const view = withHand(makeExpansionView('cities', { legalActions: [] }), {
      wood: 1,
      wheat: 2,
      ore: 1,
    });
    const prices = projectBuildTiles(view).map((tile) => [
      tile.choice,
      tile.price.map(({ card, isHeld }) => `${isHeld ? '+' : '-'}${card}`).join(' '),
    ]);
    expect(prices).toStrictEqual([
      ['road', '+wood -brick'],
      ['settlement', '+wood -brick +wheat -wool'],
      ['city', '+wheat +wheat +ore -ore -ore'],
      ['city-wall', '-brick -brick'],
      ['defender', '-wool +ore'],
    ]);
  });

  it('prices a ship and a development card', () => {
    const tiles = projectBuildTiles(
      withHand(makeExpansionView('base-sea', { legalActions: [] }), {}),
    );
    const priceOf = (choice: string) => tiles.find((tile) => tile.choice === choice)?.price;
    expect(priceOf('ship')).toStrictEqual(projectPrice({ wood: 1, wool: 1 }, {}));
    expect(priceOf('development-card')).toStrictEqual(
      projectPrice({ wheat: 1, wool: 1, ore: 1 }, {}),
    );
  });

  it('writes no price on a road the server gives, and the whole price on one it sells', () => {
    const legalActions = [{ type: 'place-road', edge: 1 }] as const;
    const main = { phase: 'main', setup: null, turn: TURN, legalActions } as const;
    const poor = withHand(makeExpansionView('base', main), { wood: 1 });
    expect(projectBuildTiles(poor)[0]?.price).toStrictEqual([]);
    const rich = withHand(makeExpansionView('base', main), { wood: 1, brick: 1 });
    expect(projectBuildTiles(rich)[0]?.price).toHaveLength(2);
  });

  it('counts the ships, the walls left and offers a defender for any defender action', () => {
    const sea = makeExpansionView('base-sea', {
      phase: 'main',
      setup: null,
      turn: TURN,
      legalActions: [{ type: 'move-ship', from: 1, to: 2 }],
    });
    const ship = projectBuildTiles(sea)[1];
    expect([ship?.choice, ship?.isAvailable, ship?.left]).toStrictEqual([
      'ship',
      true,
      sea.seats[0]?.supply.ships,
    ]);
    const base = makeExpansionView('cities');
    const cities = makeExpansionView('cities', {
      phase: 'main',
      setup: null,
      turn: TURN,
      buildings: [
        { vertex: 3, seat: 0, kind: 'city' },
        { vertex: 9, seat: 1, kind: 'city' },
        { vertex: 15, seat: 1, kind: 'city' },
      ],
      cities: base.cities === null ? null : { ...base.cities, cityWalls: [3, 9, 15] },
      legalActions: [{ type: 'chase-blocker', defender: 4 }],
    });
    const tiles = projectBuildTiles(cities);
    const wall = tiles.find((tile) => tile.choice === 'city-wall');
    const defender = tiles.find((tile) => tile.choice === 'defender');
    expect([wall?.choice, wall?.isAvailable, wall?.left]).toStrictEqual(['city-wall', false, 2]);
    expect([defender?.choice, defender?.isAvailable, defender?.left]).toStrictEqual([
      'defender',
      true,
      null,
    ]);
  });

  it('offers no purchase during setup, even the road the setup places', () => {
    const view = makeFixtureView({
      phase: 'setup',
      legalActions: [{ type: 'place-road', edge: 1 }],
    });
    expect(projectBuildTiles(view)[0]?.isAvailable).toBe(false);
  });

  it('offers nothing during setup and no supply to a spectator', () => {
    const view = makeFixtureView({}, { kind: 'spectator' });
    const tiles = projectBuildTiles(view);
    expect(tiles.some((tile) => tile.isAvailable)).toBe(false);
    expect(tiles.slice(0, 3).map((tile) => tile.left)).toStrictEqual([null, null, null]);
  });
});

describe('projectBuildRows', () => {
  const view = makeFixtureView({ phase: 'main', setup: null, turn: TURN });

  it('adds to each tile whether it can be planned', () => {
    const [road] = projectBuildTiles(view);
    const [planned] = projectBuildRows(view, (choice) => choice === road?.choice);
    expect(planned).toStrictEqual({ ...road, isPlannable: true, isPressable: true });
  });

  it('presses a tile that can be built, and none that can neither be built nor planned', () => {
    const rows = projectBuildRows(view, () => false);
    expect(rows.map((row) => row.isPressable)).toEqual(
      projectBuildTiles(view).map((tile) => tile.isAvailable),
    );
    expect(rows.some((row) => row.isPlannable)).toBe(false);
  });
});
