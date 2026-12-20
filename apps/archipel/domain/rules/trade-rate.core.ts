import type { PortTrade, Resource } from '../board/board.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';

export const BANK_RATE = 4;
export const GENERIC_PORT_RATE = 3;
export const RESOURCE_PORT_RATE = 2;

export type TradeRates = Readonly<Record<Resource, number>>;

function keyOfPortTrade(trade: PortTrade): Resource | 'generic' {
  return trade.kind === 'generic' ? 'generic' : trade.resource;
}

// @FollowsBlueprint core-lookup-table
export function computeTradeRates(state: GameState, seat: SeatIndex): TradeRates {
  const ownVertices = new Set(
    state.buildings.filter((building) => building.seat === seat).map((building) => building.vertex),
  );
  const ports = state.board.ports.filter((port) =>
    port.vertices.some((vertex) => ownVertices.has(vertex)),
  );
  const portKeys = new Set(ports.map((port) => keyOfPortTrade(port.trade)));
  const baseRate = portKeys.has('generic') ? GENERIC_PORT_RATE : BANK_RATE;
  const rateOf = (resource: Resource): number =>
    portKeys.has(resource) ? RESOURCE_PORT_RATE : baseRate;
  return {
    wood: rateOf('wood'),
    brick: rateOf('brick'),
    wheat: rateOf('wheat'),
    wool: rateOf('wool'),
    ore: rateOf('ore'),
  };
}
