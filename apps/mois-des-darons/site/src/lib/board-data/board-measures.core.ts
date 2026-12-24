import type { Dimension, Measure } from '@domain/board.types';
import type { BoardData, BoardFact } from './board-facts.core';

const PERCENT = 100;
const TENTHS = 10;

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

const COMPUTATION_BY_MEASURE: Readonly<Record<Measure, (group: FactGroup) => number | null>> = {
  points: ({ facts }) => addUpPoints(facts),
  successes: ({ facts }) => facts.length,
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

export function roundMeasure(measure: Measure, value: number): number {
  if (measure === 'goal-share') return Math.floor(value);
  return Math.round(value * TENTHS) / TENTHS;
}
