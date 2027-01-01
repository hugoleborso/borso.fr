import { measureClash, measureSpill, type Shape } from './board-shape.utils';

const SEEN_CLASH = 0.0025;

export interface PortOutline {
  readonly sign: Shape;
  readonly piers: readonly Shape[];
}

export interface Bay {
  readonly frame: Shape;
  readonly forbidden: readonly Shape[];
}

export interface Moorings<TPort> {
  readonly moorInTurn: (scale: number) => readonly TPort[];
  readonly moorBeside: (port: TPort, others: readonly TPort[]) => TPort;
  readonly moorAnywhere: (port: TPort, others: readonly TPort[]) => TPort;
  readonly measure: (port: TPort, others: readonly TPort[]) => number;
}

interface Settling<TPort> {
  readonly ports: readonly TPort[];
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
  { sign, piers }: PortOutline,
  { frame, forbidden }: Bay,
  others: readonly PortOutline[],
): number {
  const closed = [...forbidden, ...others.map((other) => other.sign)];
  const crossed = others.flatMap((other) => other.piers);
  return (
    measureSeen([measureSpill(sign, frame)]) +
    measureSeen(listClashes([sign], closed)) +
    measureSeen(listClashes(piers, crossed))
  );
}

function withoutPortAt<TPort>(ports: readonly TPort[], index: number): TPort[] {
  return ports.filter((_port, position) => position !== index);
}

function moorAgain<TPort>(
  moored: readonly TPort[],
  { moorBeside, moorAnywhere, measure }: Moorings<TPort>,
  isFarFirst: boolean,
): TPort[] {
  const ports = [...moored];
  const listOthers = (index: number) => withoutPortAt(ports, index);
  const moor = (port: TPort, others: readonly TPort[]) => {
    const beside = isFarFirst ? null : moorBeside(port, others);
    return beside !== null && measure(beside, others) === 0 ? beside : moorAnywhere(port, others);
  };
  for (const [index, port] of ports.entries()) {
    const others = listOthers(index);
    if (measure(port, others) === 0) continue;
    const free = moor(port, others);
    const chosen = measure(free, others) === 0 ? free : moor(port, []);
    ports[index] = chosen;
    for (const [other, bumped] of ports.entries())
      if (other !== index && measure(bumped, [chosen]) > 0)
        ports[other] = moor(bumped, listOthers(other));
  }
  return ports;
}

function untangle<TPort>(moored: readonly TPort[], moorings: Moorings<TPort>): Settling<TPort> {
  const weigh = (ports: readonly TPort[]) => ({
    ports,
    tangle: ports.reduce(
      (sum, port, index) => sum + moorings.measure(port, withoutPortAt(ports, index)),
      0,
    ),
  });
  let latest = weigh(moored);
  let calmest = latest;
  // Stryker disable next-line ConditionalExpression: equivalent mutant, no settling is calmer than one without a tangle, only slower to look for.
  if (latest.tangle === 0) return latest;
  for (const isFarFirst of [false, true])
    do {
      latest = weigh(moorAgain(latest.ports, moorings, isFarFirst));
      if (latest.tangle < calmest.tangle) calmest = latest;
    } while (latest === calmest);
  return calmest;
}

export function settlePorts<TPort>(
  scale: { readonly wanted: number; readonly smallest: number },
  moorings: Moorings<TPort>,
): readonly TPort[] {
  const wanted = untangle(moorings.moorInTurn(scale.wanted), moorings);
  if (wanted.tangle === 0) return wanted.ports;
  const smallest = untangle(moorings.moorInTurn(scale.smallest), moorings);
  return (smallest.tangle < wanted.tangle ? smallest : wanted).ports;
}
