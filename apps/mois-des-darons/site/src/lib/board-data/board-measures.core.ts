import type { ADDITIVE_MEASURES, Dimension, Measure } from '@domain/board.types';
import type { BoardData, BoardFact } from './board-facts.core';

const PERCENT = 100;
const TENTHS = 10;

type AdditiveMeasure = (typeof ADDITIVE_MEASURES)[number];
export type FactGroup = Pick<BoardData, 'facts' | 'members'>;

function addUpPoints(facts: readonly BoardFact[]): number {
  return facts.reduce((total, fact) => total + fact.points, 0);
}

function countDistinct(facts: readonly BoardFact[], dimension: Dimension): number {
  return new Set(facts.map((fact) => fact[dimension])).size;
}

function computeGoalShare({ facts, members }: FactGroup): number | null {
  const goalByMember = new Map(
    members.flatMap(({ id, goalPoints }) => (goalPoints === null ? [] : [[id, goalPoints]])),
  );
  if (goalByMember.size === 0) return null;
  const goal = [...goalByMember.values()].reduce((total, points) => total + points, 0);
  return (addUpPoints(facts.filter(({ member }) => goalByMember.has(member))) * PERCENT) / goal;
}

const TOTAL_BY_MEASURE: Readonly<Record<AdditiveMeasure, (group: FactGroup) => number>> = {
  points: ({ facts }) => addUpPoints(facts),
  successes: ({ facts }) => facts.length,
};

const COMPUTATION_BY_MEASURE: Readonly<Record<Measure, (group: FactGroup) => number | null>> = {
  ...TOTAL_BY_MEASURE,
  'goal-share': computeGoalShare,
  'points-per-success': ({ facts }) => (facts.length === 0 ? 0 : addUpPoints(facts) / facts.length),
  members: ({ facts }) => countDistinct(facts, 'member'),
  tasks: ({ facts }) => countDistinct(facts, 'task'),
  'active-days': ({ facts }) => countDistinct(facts, 'day'),
};

// @FollowsBlueprint core-lookup-table
export function computeMeasure(measure: Measure, group: FactGroup): number | null {
  return COMPUTATION_BY_MEASURE[measure](group);
}

export function readMeasure(measure: Measure, group: FactGroup): number | null {
  const value = computeMeasure(measure, group);
  return value === null ? null : roundMeasure(measure, value);
}

export function computeTotal(measure: AdditiveMeasure, group: FactGroup): number {
  return TOTAL_BY_MEASURE[measure](group);
}

export function roundMeasure(measure: Measure, value: number): number {
  if (measure === 'goal-share') return Math.floor(value);
  return Math.round(value * TENTHS) / TENTHS;
}
