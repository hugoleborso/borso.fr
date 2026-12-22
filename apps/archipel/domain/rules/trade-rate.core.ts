import {
  type HandCard,
  type Port,
  type PortTrade,
  RESOURCES,
  type Resource,
  type Tile,
} from '../board/board.types';
import { requireTile } from '../board/board-graph.core';
import { readTerrain } from '../board/coast.core';
import type { ImprovementTrack, Merchant } from '../cities/cities.types';
import type { SeatIndex } from '../game-settings.types';
import type { Building } from '../game-state.types';

export const BANK_RATE = 4;
export const GENERIC_PORT_RATE = 3;
export const RESOURCE_PORT_RATE = 2;
export const TRADE_HOUSE_LEVEL = 3;
export const TRADE_HOUSE_COMMODITY_RATE = 2;
export const CHEAP_TRADE_RATE = 2;

export type TradeRates = Readonly<Record<HandCard, number>>;

export interface RateSource {
  readonly board: { readonly ports: readonly Port[]; readonly tiles: readonly Tile[] };
  readonly buildings: readonly Building[];
  readonly cities: {
    readonly seats: readonly {
      readonly seat: SeatIndex;
      readonly improvements: Readonly<Record<ImprovementTrack, number>>;
      readonly cheapTradeCard: HandCard | null;
    }[];
    readonly merchant: Merchant | null;
  } | null;
}

function computeCommodityRate(state: RateSource, seat: SeatIndex, baseRate: number): number {
  const tradeLevel =
    state.cities?.seats.find((current) => current.seat === seat)?.improvements.trade ?? 0;
  return tradeLevel >= TRADE_HOUSE_LEVEL ? TRADE_HOUSE_COMMODITY_RATE : baseRate;
}

function listMerchantResources(state: RateSource, seat: SeatIndex): Resource[] {
  const merchant = state.cities?.merchant;
  const terrain =
    merchant?.seat === seat ? readTerrain(requireTile(state.board, merchant.tile).face) : null;
  return RESOURCES.filter((resource) => resource === terrain);
}

function listCheapCards(state: RateSource, seat: SeatIndex): (HandCard | null | undefined)[] {
  const own = state.cities?.seats.find((current) => current.seat === seat)?.cheapTradeCard;
  return [own, ...listMerchantResources(state, seat)];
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
  const cheap = new Set(listCheapCards(state, seat));
  const commodityRate = computeCommodityRate(state, seat, baseRate);
  const rateOf = (card: HandCard, rate: number): number =>
    cheap.has(card) ? CHEAP_TRADE_RATE : rate;
  const resourceRateOf = (resource: Resource): number =>
    rateOf(resource, portKeys.has(resource) ? RESOURCE_PORT_RATE : baseRate);
  return {
    wood: resourceRateOf('wood'),
    brick: resourceRateOf('brick'),
    wheat: resourceRateOf('wheat'),
    wool: resourceRateOf('wool'),
    ore: resourceRateOf('ore'),
    paper: rateOf('paper', commodityRate),
    cloth: rateOf('cloth', commodityRate),
    coin: rateOf('coin', commodityRate),
  };
}
