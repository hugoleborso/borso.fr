import type { HandCard, Port, PortTrade, Resource } from '../board/board.types';
import type { ImprovementTrack } from '../cities/cities.types';
import type { SeatIndex } from '../game-settings.types';
import type { Building } from '../game-state.types';

export const BANK_RATE = 4;
export const GENERIC_PORT_RATE = 3;
export const RESOURCE_PORT_RATE = 2;
export const TRADE_HOUSE_LEVEL = 3;
export const TRADE_HOUSE_COMMODITY_RATE = 2;

export type TradeRates = Readonly<Record<HandCard, number>>;

export interface RateSource {
  readonly board: { readonly ports: readonly Port[] };
  readonly buildings: readonly Building[];
  readonly cities: {
    readonly seats: readonly {
      readonly seat: SeatIndex;
      readonly improvements: Readonly<Record<ImprovementTrack, number>>;
    }[];
  } | null;
}

function computeCommodityRate(state: RateSource, seat: SeatIndex, baseRate: number): number {
  const tradeLevel =
    state.cities?.seats.find((current) => current.seat === seat)?.improvements.trade ?? 0;
  return tradeLevel >= TRADE_HOUSE_LEVEL ? TRADE_HOUSE_COMMODITY_RATE : baseRate;
}

function keyOfPortTrade(trade: PortTrade): Resource | 'generic' {
  return trade.kind === 'generic' ? 'generic' : trade.resource;
}

// @FollowsBlueprint core-lookup-table
export function computeTradeRates(state: RateSource, seat: SeatIndex): TradeRates {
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
  const commodityRate = computeCommodityRate(state, seat, baseRate);
  return {
    wood: rateOf('wood'),
    brick: rateOf('brick'),
    wheat: rateOf('wheat'),
    wool: rateOf('wool'),
    ore: rateOf('ore'),
    paper: commodityRate,
    cloth: commodityRate,
    coin: commodityRate,
  };
}
