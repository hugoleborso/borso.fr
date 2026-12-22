// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: 2026 Jackson Stokes
// SPDX-FileContributor: weights ported from https://github.com/jvstokes/catan engine/catan.cpp (BotStyle, STYLES), mapped onto Archipel's three styles
import type { Resource } from '@domain/board/board.types';
import type { BotStyle } from '@domain/game-settings.types';

// @FollowsBlueprint core-lookup-table
export interface StyleWeights {
  readonly resources: Readonly<Record<Resource, number>>;
  readonly production: number;
  readonly distinctResources: number;
  readonly reachableSpots: number;
  readonly roadLength: number;
  readonly knightsPlayed: number;
  readonly knightsHeld: number;
  readonly progressCardsHeld: number;
  readonly developmentPurchase: number;
  readonly cityReady: number;
  readonly settlementReady: number;
  readonly developmentReady: number;
}

const GREEDY_WEIGHTS: StyleWeights = {
  resources: { wood: 1.0, brick: 1.0, wool: 0.85, wheat: 1.15, ore: 1.15 },
  production: 0.9,
  distinctResources: 1.5,
  reachableSpots: 1.2,
  roadLength: 0.25,
  knightsPlayed: 0.6,
  knightsHeld: 1.0,
  progressCardsHeld: 1.4,
  developmentPurchase: 2.2,
  cityReady: 3.0,
  settlementReady: 2.5,
  developmentReady: 0.8,
};

const CITY_WEIGHTS: StyleWeights = {
  resources: { wood: 0.7, brick: 0.7, wool: 0.7, wheat: 1.45, ore: 1.55 },
  production: 1.1,
  distinctResources: 1.0,
  reachableSpots: 0.8,
  roadLength: 0.15,
  knightsPlayed: 0.6,
  knightsHeld: 1.0,
  progressCardsHeld: 1.2,
  developmentPurchase: 1.5,
  cityReady: 6.5,
  settlementReady: 1.5,
  developmentReady: 0.6,
};

const ROAD_WEIGHTS: StyleWeights = {
  resources: { wood: 1.45, brick: 1.45, wool: 0.8, wheat: 0.9, ore: 0.75 },
  production: 0.9,
  distinctResources: 1.5,
  reachableSpots: 1.8,
  roadLength: 1.2,
  knightsPlayed: 0.4,
  knightsHeld: 0.8,
  progressCardsHeld: 1.2,
  developmentPurchase: 1.2,
  cityReady: 2.0,
  settlementReady: 3.0,
  developmentReady: 0.4,
};

export const STYLE_WEIGHTS: Readonly<Record<BotStyle, StyleWeights>> = {
  merchant: GREEDY_WEIGHTS,
  builder: CITY_WEIGHTS,
  cautious: ROAD_WEIGHTS,
};
