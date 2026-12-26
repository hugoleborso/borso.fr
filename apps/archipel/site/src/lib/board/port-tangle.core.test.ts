import { describe, expect, it, vi } from 'vitest';
import { type Shape, traceBox } from './board-shape.utils';
import { type Harbour, measureTangle, settleFleet, type ShipOutline } from './port-tangle.core';

const PRECISION = 9;
const UNSEEN = 0.0025;
const FRAME = traceBox({ centre: { x: 0, y: 0 }, width: 20, height: 20 });

function boxAt(across: number, down = 0): Shape {
  return traceBox({ centre: { x: across, y: down }, width: 1, height: 1 });
}

function shipOf(body: readonly Shape[], piers: readonly Shape[] = []): ShipOutline {
  return { body, piers };
}

// @FollowsBlueprint test-pure-unit
describe('the tangle of a port', () => {
  const bay = { frame: FRAME, forbidden: [boxAt(5)] };

  it('is nothing for a ship that touches nothing', () => {
    expect(measureTangle(shipOf([boxAt(0)], [boxAt(2)]), bay, [])).toBe(0);
  });

  it('counts the deepest clash of the ship, with a closed place or with another ship', () => {
    const ship = shipOf([boxAt(0), boxAt(4.1)]);
    expect(measureTangle(ship, bay, [])).toBeCloseTo(0.1 - UNSEEN, PRECISION);
    const other = shipOf([boxAt(0.7)]);
    expect(measureTangle(ship, bay, [other])).toBeCloseTo(0.3 - UNSEEN, PRECISION);
  });

  it('counts a part that leaves the frame', () => {
    const ship = shipOf([boxAt(0), boxAt(9.7)]);
    expect(measureTangle(ship, bay, [])).toBeCloseTo(0.2 - UNSEEN, PRECISION);
  });

  it('adds the piers that cross those of another ship to the ships that clash', () => {
    const ship = shipOf([boxAt(0)], [boxAt(0, 3)]);
    const other = shipOf([boxAt(0.9)], [boxAt(0.8, 3)]);
    expect(measureTangle(ship, bay, [other])).toBeCloseTo(0.1 + 0.2 - UNSEEN * 2, PRECISION);
  });

  it('forgives a clash too small to be seen', () => {
    expect(measureTangle(shipOf([boxAt(4.002)]), bay, [])).toBe(0);
    expect(measureTangle(shipOf([boxAt(4.003)]), bay, [])).toBeGreaterThan(0);
  });
});

interface Ship {
  readonly name: string;
  readonly at: number;
}

interface Quay {
  readonly wanted: readonly Ship[];
  readonly smallest?: readonly Ship[];
  readonly closed?: Readonly<Record<number, number>>;
  readonly beside?: (ship: Ship, others: readonly Ship[]) => number;
  readonly anywhere?: (ship: Ship, others: readonly Ship[]) => number;
}

const SCALE = { wanted: 12, smallest: 11 };
const stayPut = ({ at }: Ship) => at;

function openHarbour({
  wanted,
  smallest = [],
  closed = {},
  beside = stayPut,
  anywhere = stayPut,
}: Quay) {
  return {
    moorInTurn: vi.fn((scale: number) => (scale === SCALE.wanted ? wanted : smallest)),
    moorBeside: vi.fn((ship: Ship, others: readonly Ship[]) => ({
      ...ship,
      at: beside(ship, others),
    })),
    moorAnywhere: vi.fn((ship: Ship, others: readonly Ship[]) => ({
      ...ship,
      at: anywhere(ship, others),
    })),
    measure: ({ at }: Ship, others: readonly Ship[]) =>
      (closed[at] ?? 0) + others.filter((other) => other.at === at).length,
  } satisfies Harbour<Ship>;
}

function writeBerths(ships: readonly Ship[]): string {
  return ships.map(({ name, at }) => `${name}${at}`).join(' ');
}

describe('a fleet of ports', () => {
  const [first, second] = [
    { name: 'a', at: 1 },
    { name: 'b', at: 2 },
  ];
  const onFirst = { name: 'b', at: 1 };

  it('stays as it was moored, at full size, when no ship is tangled', () => {
    const harbour = openHarbour({ wanted: [first, second], anywhere: () => 9 });
    expect(settleFleet(SCALE, harbour)).toEqual([first, second]);
    expect(harbour.moorInTurn.mock.calls).toEqual([[SCALE.wanted]]);
    expect(harbour.moorBeside).not.toHaveBeenCalled();
    expect(harbour.moorAnywhere).not.toHaveBeenCalled();
  });

  it('moves a tangled ship beside its berth when it is free there, and no other', () => {
    const harbour = openHarbour({
      wanted: [first, onFirst, { name: 'c', at: 5 }],
      beside: ({ at }) => at + 1,
      anywhere: () => 9,
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a2 b1 c5');
    expect(harbour.moorAnywhere).not.toHaveBeenCalled();
  });

  it('moves a tangled ship anywhere when no berth beside its own is free', () => {
    const harbour = openHarbour({ wanted: [first, onFirst], anywhere: () => 9 });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a9 b1');
    expect(harbour.moorBeside).toHaveBeenCalledTimes(1);
    expect(harbour.moorInTurn).toHaveBeenCalledTimes(1);
  });

  it('gives a ship that is free nowhere the berth it would have alone, and moves the ship there', () => {
    const harbour = openHarbour({
      wanted: [first, second, { name: 'c', at: 3 }],
      closed: { 1: 1 },
      anywhere: ({ name }, others) => {
        if (name === 'a') return others.length === 0 ? 2 : 1;
        return others.some(({ at }) => at === 2) ? 7 : 2;
      },
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a2 b7 c3');
  });

  it('lets the ship it lands on look beside its own berth at once', () => {
    const harbour = openHarbour({
      wanted: [{ name: 'a', at: 2 }, onFirst],
      closed: { 1: 1 },
      beside: ({ name, at }) => (name === 'a' ? 7 : at),
      anywhere: ({ name, at }, others) => (name === 'b' && others.length === 0 ? 2 : at),
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a7 b2');
  });

  it('goes on while each round leaves less of a tangle', () => {
    const harbour = openHarbour({
      wanted: [first],
      closed: { 1: 9, 2: 8, 3: 7, 4: 6, 5: 5, 6: 4 },
      anywhere: ({ at }) => at + 1,
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a7');
  });

  it('looks far from the start once the berths beside lead nowhere', () => {
    const harbour = openHarbour({
      wanted: [first, second, { name: 'c', at: 3 }],
      closed: { 1: 1 },
      beside: ({ name, at }) => (name === 'a' ? second.at : at),
      anywhere: ({ name, at }, others) => {
        if (name === 'a') return others.length === 0 ? 3 : at;
        return name === 'c' ? 7 : at;
      },
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a3 b2 c7');
  });

  it('keeps the calmest fleet it saw when a later round makes it worse', () => {
    const harbour = openHarbour({
      wanted: [first],
      smallest: [first],
      closed: { 1: 2, 2: 1, 3: 5 },
      anywhere: ({ at }) => Math.min(at + 1, 3),
    });
    expect(writeBerths(settleFleet(SCALE, harbour))).toBe('a2');
  });

  it('takes the smallest size only when it leaves less of a tangle', () => {
    const closed = { 1: 2, 2: 2, 3: 1, 4: 3 };
    const settleAt = (berth: number) =>
      writeBerths(
        settleFleet(
          SCALE,
          openHarbour({ wanted: [first], smallest: [{ name: 's', at: berth }], closed }),
        ),
      );
    expect([settleAt(3), settleAt(2), settleAt(4)]).toEqual(['s3', 'a1', 'a1']);
  });
});
