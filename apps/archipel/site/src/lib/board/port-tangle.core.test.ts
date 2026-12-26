import { describe, expect, it, vi } from 'vitest';
import { type Shape, traceBox } from './board-shape.utils';
import { type Moorings, measureTangle, settlePorts, type PortOutline } from './port-tangle.core';

const PRECISION = 9;
const UNSEEN = 0.0025;
const FRAME = traceBox({ centre: { x: 0, y: 0 }, width: 20, height: 20 });

function boxAt(across: number, down = 0): Shape {
  return traceBox({ centre: { x: across, y: down }, width: 1, height: 1 });
}

function portOf(sign: Shape, piers: readonly Shape[] = []): PortOutline {
  return { sign, piers };
}

// @FollowsBlueprint test-pure-unit
describe('the tangle of a port', () => {
  const bay = { frame: FRAME, forbidden: [boxAt(5)] };

  it('is nothing for a port that touches nothing', () => {
    expect(measureTangle(portOf(boxAt(0), [boxAt(2)]), bay, [])).toBe(0);
  });

  it('counts the deepest clash of the port, with a closed place or with another port', () => {
    const port = portOf(boxAt(4.1));
    expect(measureTangle(port, bay, [])).toBeCloseTo(0.1 - UNSEEN, PRECISION);
    const other = portOf(boxAt(3.4));
    expect(measureTangle(port, bay, [other])).toBeCloseTo(0.3 - UNSEEN, PRECISION);
  });

  it('counts a sign that leaves the frame', () => {
    const port = portOf(boxAt(9.7));
    expect(measureTangle(port, bay, [])).toBeCloseTo(0.2 - UNSEEN, PRECISION);
  });

  it('adds the piers that cross those of another port to the ports that clash', () => {
    const port = portOf(boxAt(0), [boxAt(0, 3)]);
    const other = portOf(boxAt(0.9), [boxAt(0.8, 3)]);
    expect(measureTangle(port, bay, [other])).toBeCloseTo(0.1 + 0.2 - UNSEEN * 2, PRECISION);
  });

  it('forgives a clash too small to be seen', () => {
    expect(measureTangle(portOf(boxAt(4.002)), bay, [])).toBe(0);
    expect(measureTangle(portOf(boxAt(4.003)), bay, [])).toBeGreaterThan(0);
  });
});

interface Port {
  readonly name: string;
  readonly at: number;
}

interface Quay {
  readonly wanted: readonly Port[];
  readonly smallest?: readonly Port[];
  readonly closed?: Readonly<Record<number, number>>;
  readonly beside?: (port: Port, others: readonly Port[]) => number;
  readonly anywhere?: (port: Port, others: readonly Port[]) => number;
}

const SCALE = { wanted: 12, smallest: 11 };
const stayPut = ({ at }: Port) => at;

function openMoorings({
  wanted,
  smallest = [],
  closed = {},
  beside = stayPut,
  anywhere = stayPut,
}: Quay) {
  return {
    moorInTurn: vi.fn((scale: number) => (scale === SCALE.wanted ? wanted : smallest)),
    moorBeside: vi.fn((port: Port, others: readonly Port[]) => ({
      ...port,
      at: beside(port, others),
    })),
    moorAnywhere: vi.fn((port: Port, others: readonly Port[]) => ({
      ...port,
      at: anywhere(port, others),
    })),
    measure: ({ at }: Port, others: readonly Port[]) =>
      (closed[at] ?? 0) + others.filter((other) => other.at === at).length,
  } satisfies Moorings<Port>;
}

function writeBerths(ports: readonly Port[]): string {
  return ports.map(({ name, at }) => `${name}${at}`).join(' ');
}

describe('the ports of a board', () => {
  const [first, second] = [
    { name: 'a', at: 1 },
    { name: 'b', at: 2 },
  ];
  const onFirst = { name: 'b', at: 1 };

  it('stays as it was moored, at full size, when no port is tangled', () => {
    const moorings = openMoorings({ wanted: [first, second], anywhere: () => 9 });
    expect(settlePorts(SCALE, moorings)).toEqual([first, second]);
    expect(moorings.moorInTurn.mock.calls).toEqual([[SCALE.wanted]]);
    expect(moorings.moorBeside).not.toHaveBeenCalled();
    expect(moorings.moorAnywhere).not.toHaveBeenCalled();
  });

  it('moves a tangled port beside its berth when it is free there, and no other', () => {
    const moorings = openMoorings({
      wanted: [first, onFirst, { name: 'c', at: 5 }],
      beside: ({ at }) => at + 1,
      anywhere: () => 9,
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a2 b1 c5');
    expect(moorings.moorAnywhere).not.toHaveBeenCalled();
  });

  it('moves a tangled port anywhere when no berth beside its own is free', () => {
    const moorings = openMoorings({ wanted: [first, onFirst], anywhere: () => 9 });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a9 b1');
    expect(moorings.moorBeside).toHaveBeenCalledTimes(1);
    expect(moorings.moorInTurn).toHaveBeenCalledTimes(1);
  });

  it('gives a port that is free nowhere the berth it would have alone, and moves the port there', () => {
    const moorings = openMoorings({
      wanted: [first, second, { name: 'c', at: 3 }],
      closed: { 1: 1 },
      anywhere: ({ name }, others) => {
        if (name === 'a') return others.length === 0 ? 2 : 1;
        return others.some(({ at }) => at === 2) ? 7 : 2;
      },
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a2 b7 c3');
  });

  it('lets the port it lands on look beside its own berth at once', () => {
    const moorings = openMoorings({
      wanted: [{ name: 'a', at: 2 }, onFirst],
      closed: { 1: 1 },
      beside: ({ name, at }) => (name === 'a' ? 7 : at),
      anywhere: ({ name, at }, others) => (name === 'b' && others.length === 0 ? 2 : at),
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a7 b2');
  });

  it('goes on while each round leaves less of a tangle', () => {
    const moorings = openMoorings({
      wanted: [first],
      closed: { 1: 9, 2: 8, 3: 7, 4: 6, 5: 5, 6: 4 },
      anywhere: ({ at }) => at + 1,
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a7');
  });

  it('looks far from the start once the berths beside lead nowhere', () => {
    const moorings = openMoorings({
      wanted: [first, second, { name: 'c', at: 3 }],
      closed: { 1: 1 },
      beside: ({ name, at }) => (name === 'a' ? second.at : at),
      anywhere: ({ name, at }, others) => {
        if (name === 'a') return others.length === 0 ? 3 : at;
        return name === 'c' ? 7 : at;
      },
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a3 b2 c7');
  });

  it('keeps the calmest ports it saw when a later round makes it worse', () => {
    const moorings = openMoorings({
      wanted: [first],
      smallest: [first],
      closed: { 1: 2, 2: 1, 3: 5 },
      anywhere: ({ at }) => Math.min(at + 1, 3),
    });
    expect(writeBerths(settlePorts(SCALE, moorings))).toBe('a2');
  });

  it('takes the smallest size only when it leaves less of a tangle', () => {
    const closed = { 1: 2, 2: 2, 3: 1, 4: 3 };
    const settleAt = (berth: number) =>
      writeBerths(
        settlePorts(
          SCALE,
          openMoorings({ wanted: [first], smallest: [{ name: 's', at: berth }], closed }),
        ),
      );
    expect([settleAt(3), settleAt(2), settleAt(4)]).toEqual(['s3', 'a1', 'a1']);
  });
});
