import { CLOSED_DIMENSION_VALUES } from '@domain/board-rules.core';
import type { BoardFilter, BoardSlice, Dimension } from '@domain/board.types';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { listDimensionValues } from '../../lib/board-data/board-dimensions.core';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import type { SettingsPatch } from './component-wishes.core';

type FilteredSlice = Pick<BoardSlice, 'filters'>;

const NUMBERED_DIMENSIONS = new Set<Dimension>(['day', 'hour']);
const SHORT_NAME_POSITION = 1;

interface FilterChoice {
  readonly value: string;
  readonly name: string;
  readonly shownName: string;
  readonly isKept: boolean;
  readonly isDisabled: boolean;
}

function findFilterValues(filters: readonly BoardFilter[], dimension: Dimension) {
  return filters.find((filter) => filter.dimension === dimension)?.values ?? [];
}

function listFilterableValues(dimension: Dimension, data: BoardData): readonly string[] {
  const closed: Readonly<Partial<Record<Dimension, readonly string[]>>> = CLOSED_DIMENSION_VALUES;
  return closed[dimension] ?? listDimensionValues(dimension, data);
}

export function selectFilterLayout(dimension: Dimension): 'numbers' | 'names' {
  return NUMBERED_DIMENSIONS.has(dimension) ? 'numbers' : 'names';
}

// @FollowsBlueprint core-view-projection
export function listFilterChoices(
  { filters }: FilteredSlice,
  dimension: Dimension,
  data: BoardData,
  listNames: (dimension: Dimension, value: string) => readonly string[],
): readonly FilterChoice[] {
  const kept = findFilterValues(filters, dimension);
  const isFull = kept.length >= INPUT_BOUNDS.filterValues.maximum;
  return listFilterableValues(dimension, data).map((value) => {
    const names = listNames(dimension, value);
    const [name = ''] = names;
    const isKept = kept.includes(value);
    return {
      value,
      name,
      shownName:
        selectFilterLayout(dimension) === 'numbers' ? (names[SHORT_NAME_POSITION] ?? name) : name,
      isKept,
      isDisabled: isFull && !isKept,
    };
  });
}

export function countKeptValues({ filters }: FilteredSlice, dimension: Dimension): number {
  return findFilterValues(filters, dimension).length;
}

export function selectFirstFilteredDimension({ filters }: FilteredSlice): Dimension {
  const [first] = filters;
  return first?.dimension ?? 'member';
}

export function clearFilter({ filters }: FilteredSlice, dimension: Dimension): SettingsPatch {
  return { filters: filters.filter((filter) => filter.dimension !== dimension) };
}

export function toggleFilterValue(
  slice: FilteredSlice,
  dimension: Dimension,
  value: string,
): SettingsPatch {
  const kept = findFilterValues(slice.filters, dimension);
  const values = kept.includes(value) ? kept.filter((one) => one !== value) : [...kept, value];
  if (values.length === 0) return clearFilter(slice, dimension);
  const isNew = kept.length === 0;
  return {
    filters: isNew
      ? [...slice.filters, { dimension, values }]
      : slice.filters.map((filter) =>
          filter.dimension === dimension ? { dimension, values } : filter,
        ),
  };
}

export function writeFilterLabel(name: string, keptCount: number): string {
  return keptCount === 0 ? name : `${name} (${keptCount})`;
}
