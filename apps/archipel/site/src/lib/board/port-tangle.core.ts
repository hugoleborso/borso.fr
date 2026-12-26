import { measureClash, measureSpill, type Shape } from './board-shape.utils';

const SEEN_CLASH = 0.0025;

export interface ShipOutline {
  readonly body: readonly Shape[];
  readonly piers: readonly Shape[];
}

export interface Bay {
  readonly frame: Shape;
  readonly forbidden: readonly Shape[];
}

export interface Harbour<TShip> {
  readonly moorInTurn: (scale: number) => readonly TShip[];
  readonly moorBeside: (ship: TShip, others: readonly TShip[]) => TShip;
  readonly moorAnywhere: (ship: TShip, others: readonly TShip[]) => TShip;
  readonly measure: (ship: TShip, others: readonly TShip[]) => number;
}

interface Fleet<TShip> {
  readonly ships: readonly TShip[];
  readonly tangle: number;
}

function measureSeen(depths: readonly number[]): number {
  return Math.max(0, ...depths.map((depth) => depth - SEEN_CLASH));
}

function listClashes(parts: readonly Shape[], shapes: readonly Shape[]): number[] {
  return parts.flatMap((part) => shapes.map((shape) => measureClash(part, shape)));
}

// @FollowsBlueprint utils-geometry
export function measureTangle(
  { body, piers }: ShipOutline,
  { frame, forbidden }: Bay,
  others: readonly ShipOutline[],
): number {
  const closed = [...forbidden, ...others.flatMap((other) => other.body)];
  const crossed = others.flatMap((other) => other.piers);
  return (
    measureSeen(body.map((part) => measureSpill(part, frame))) +
    measureSeen(listClashes(body, closed)) +
    measureSeen(listClashes(piers, crossed))
  );
}

function moorAgain<TShip>(
  moored: readonly TShip[],
  { moorBeside, moorAnywhere, measure }: Harbour<TShip>,
  isFarFirst: boolean,
): TShip[] {
  const ships = [...moored];
  const listOthers = (index: number) => ships.toSpliced(index, 1);
  const moor = (ship: TShip, others: readonly TShip[]) => {
    const beside = isFarFirst ? null : moorBeside(ship, others);
    return beside !== null && measure(beside, others) === 0 ? beside : moorAnywhere(ship, others);
  };
  for (const [index, ship] of ships.entries()) {
    const others = listOthers(index);
    if (measure(ship, others) === 0) continue;
    const free = moor(ship, others);
    const chosen = measure(free, others) === 0 ? free : moor(ship, []);
    ships[index] = chosen;
    for (const [other, bumped] of ships.entries())
      if (other !== index && measure(bumped, [chosen]) > 0)
        ships[other] = moor(bumped, listOthers(other));
  }
  return ships;
}

function untangle<TShip>(moored: readonly TShip[], harbour: Harbour<TShip>): Fleet<TShip> {
  const weigh = (ships: readonly TShip[]) => ({
    ships,
    tangle: ships.reduce(
      (sum, ship, index) => sum + harbour.measure(ship, ships.toSpliced(index, 1)),
      0,
    ),
  });
  let latest = weigh(moored);
  let calmest = latest;
  for (const isFarFirst of [false, true])
    do {
      latest = weigh(moorAgain(latest.ships, harbour, isFarFirst));
      if (latest.tangle < calmest.tangle) calmest = latest;
    } while (latest === calmest);
  return calmest;
}

export function settleFleet<TShip>(
  scale: { readonly wanted: number; readonly smallest: number },
  harbour: Harbour<TShip>,
): readonly TShip[] {
  const wanted = untangle(harbour.moorInTurn(scale.wanted), harbour);
  if (wanted.tangle === 0) return wanted.ships;
  const smallest = untangle(harbour.moorInTurn(scale.smallest), harbour);
  return (smallest.tangle < wanted.tangle ? smallest : wanted).ships;
}
