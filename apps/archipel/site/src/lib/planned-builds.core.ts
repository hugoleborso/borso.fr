import type { Action } from '@domain/action.types';
import type { EdgeId, VertexId } from '@domain/board/board.types';
import { isDefenderOn } from '@domain/cities/cities-access.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { findBuilding, findRoad } from '@domain/rules/game-access.core';
import {
  isEdgeOnNetwork,
  isVertexOnNetwork,
  type PlacementTable,
  refuseRoadSpot,
  refuseSettlementSpot,
} from '@domain/rules/placement.core';
import { findShip } from '@domain/sea/sea-access.core';
import type { SeatView } from '@domain/views/seat-view.types';
import type { BuildChoice } from './build-choices.core';
import { isOwingDecision, selectOwnSeat } from './game-screen.core';

export type PlanChoice = 'road' | 'settlement' | 'city';

export type PlannedBuild =
  | { readonly kind: 'road'; readonly edge: EdgeId }
  | { readonly kind: 'settlement' | 'city'; readonly vertex: VertexId };

const PLAN_CHOICES: ReadonlySet<BuildChoice | null> = new Set<BuildChoice | null>([
  'road',
  'settlement',
  'city',
]);

// @FollowsBlueprint core-view-projection
export function isPlanChoice(choice: BuildChoice | null): choice is PlanChoice {
  return PLAN_CHOICES.has(choice);
}

export function isPlanningTime(view: SeatView): boolean {
  const own = selectOwnSeat(view);
  const { turn } = view;
  if (own === null || turn === null || view.rush !== null || view.phase === 'finished')
    return false;
  return turn.seat !== own && turn.buildWindow?.seat !== own && !isOwingDecision(view);
}

function isStanding(view: SeatView, own: SeatIndex, plan: PlannedBuild): boolean {
  switch (plan.kind) {
    case 'road':
      return findRoad(view, plan.edge) === null && findShip(view, plan.edge) === null;
    case 'settlement':
      return findBuilding(view, plan.vertex) === null && !isDefenderOn(view, plan.vertex);
    case 'city': {
      const building = findBuilding(view, plan.vertex);
      return building?.seat === own && building.kind === 'settlement';
    }
  }
}

export function listStandingPlans(view: SeatView, plans: readonly PlannedBuild[]): PlannedBuild[] {
  const own = selectOwnSeat(view);
  if (own === null) return [];
  return plans.filter((plan) => isStanding(view, own, plan));
}

function addPlan(table: PlacementTable, plan: PlannedBuild, own: SeatIndex): PlacementTable {
  switch (plan.kind) {
    case 'road':
      return { ...table, roads: [...table.roads, { edge: plan.edge, seat: own }] };
    case 'settlement':
      return {
        ...table,
        buildings: [...table.buildings, { vertex: plan.vertex, seat: own, kind: plan.kind }],
      };
    case 'city':
      return table;
  }
}

function readSpot(plan: PlannedBuild): number {
  return plan.kind === 'road' ? plan.edge : plan.vertex;
}

function isPlanned(plans: readonly PlannedBuild[], kind: PlanChoice, spot: number): boolean {
  return plans.some((plan) => plan.kind === kind && readSpot(plan) === spot);
}

export function listPlanActions(
  view: SeatView,
  plans: readonly PlannedBuild[],
  choice: PlanChoice,
): Action[] {
  const own = selectOwnSeat(view);
  if (own === null) return [];
  const table = plans.reduce<PlacementTable>((current, plan) => addPlan(current, plan, own), view);
  switch (choice) {
    case 'road':
      return view.board.edges
        .filter(
          (edge) =>
            isPlanned(plans, 'road', edge.id) ||
            (refuseRoadSpot(table, edge.id) === null && isEdgeOnNetwork(table, own, edge.id)),
        )
        .map((edge) => ({ type: 'place-road', edge: edge.id }));
    case 'settlement':
      return view.board.vertices
        .filter(
          (vertex) =>
            isPlanned(plans, 'settlement', vertex.id) ||
            (refuseSettlementSpot(table, vertex.id) === null &&
              isVertexOnNetwork(table, own, vertex.id)),
        )
        .map((vertex) => ({ type: 'place-settlement', vertex: vertex.id }));
    case 'city':
      return view.buildings
        .filter((building) => building.seat === own && building.kind === 'settlement')
        .map((building) => ({ type: 'place-city', vertex: building.vertex }));
  }
}

function readPlannedBuild(action: Action): PlannedBuild | null {
  switch (action.type) {
    case 'place-road':
      return { kind: 'road', edge: action.edge };
    case 'place-settlement':
      return { kind: 'settlement', vertex: action.vertex };
    case 'place-city':
      return { kind: 'city', vertex: action.vertex };
    default:
      return null;
  }
}

function isSameBuild(left: PlannedBuild, right: PlannedBuild): boolean {
  return left.kind === right.kind && readSpot(left) === readSpot(right);
}

export function togglePlan(plans: readonly PlannedBuild[], action: Action): PlannedBuild[] {
  const plan = readPlannedBuild(action);
  if (plan === null) return [...plans];
  const kept = plans.filter((current) => !isSameBuild(current, plan));
  return kept.length === plans.length ? [...plans, plan] : kept;
}

export function selectPlanChoice(view: SeatView, chosen: BuildChoice | null): PlanChoice | null {
  if (!isPlanChoice(chosen)) return null;
  return isPlanningTime(view) ? chosen : null;
}

export function canPlanBuild(
  view: SeatView,
  plans: readonly PlannedBuild[],
  build: BuildChoice,
): boolean {
  const choice = selectPlanChoice(view, build);
  return choice !== null && listPlanActions(view, plans, choice).length > 0;
}

export function showPlanTargets(
  view: SeatView,
  shown: SeatView,
  plans: readonly PlannedBuild[],
  choice: PlanChoice | null,
): SeatView {
  return choice === null ? shown : { ...shown, legalActions: listPlanActions(view, plans, choice) };
}
