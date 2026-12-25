import { CLOSED_DIMENSION_VALUES } from '@domain/board-rules.core';
import type { BoardFilter, Dimension } from '@domain/board.types';
import type { BoardData } from './board-facts.core';
import type { FactGroup } from './board-measures.core';

const listMembers = ({ members }: BoardData): readonly string[] => members.map(({ id }) => id);

const LISTING_BY_DIMENSION: Readonly<Record<Dimension, (data: BoardData) => readonly string[]>> = {
  day: ({ days }) => days,
  weekday: () => CLOSED_DIMENSION_VALUES.weekday,
  hour: ({ facts }) => {
    const hours = facts.map(({ hour }) => Number(hour));
    return CLOSED_DIMENSION_VALUES.hour.slice(Math.min(...hours), Math.max(...hours) + 1);
  },
  member: listMembers,
  task: ({ tasks }) => tasks.map(({ id }) => id),
  limit: () => CLOSED_DIMENSION_VALUES.limit,
  proof: () => CLOSED_DIMENSION_VALUES.proof,
  proposer: listMembers,
};

// @FollowsBlueprint core-lookup-table
export function listDimensionValues(dimension: Dimension, data: BoardData): readonly string[] {
  return LISTING_BY_DIMENSION[dimension](data);
}

export function listKeptValues(
  dimension: Dimension,
  data: BoardData,
  filters: readonly BoardFilter[],
): readonly string[] {
  const filter = filters.find((candidate) => candidate.dimension === dimension);
  const values = listDimensionValues(dimension, data);
  return filter === undefined ? values : values.filter((value) => filter.values.includes(value));
}

export function selectFactGroup(
  { facts, members }: FactGroup,
  filters: readonly BoardFilter[],
): FactGroup {
  return {
    facts: facts.filter((fact) =>
      filters.every(({ dimension, values }) => values.includes(fact[dimension])),
    ),
    members: members.filter(({ id }) =>
      filters.every(({ dimension, values }) => dimension !== 'member' || values.includes(id)),
    ),
  };
}
