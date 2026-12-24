/** @Feature setlists */

import { arrayMove } from '@dnd-kit/sortable';
import { ENERGY_MAX } from '@domain/input-limits.core';
import { isEnergyStored, resolveEnergyLevel } from './setlist-entry-energy.core';

const AVERAGE_DECIMALS_FACTOR = 10;

export interface EnergyCurveEntry {
  readonly id: string;
  readonly entryEnergy: number | null;
  readonly songEnergy: number | null;
}

export interface EnergyBar {
  readonly id: string;
  readonly level: number;
  readonly isStored: boolean;
  readonly heightRatio: number;
}

// @FollowsBlueprint utils-pure-module
export function buildEnergyBars(entries: readonly EnergyCurveEntry[]): EnergyBar[] {
  return entries.map((entry) => {
    const state = { entryEnergy: entry.entryEnergy, songEnergy: entry.songEnergy };
    const level = resolveEnergyLevel(state);
    return {
      id: entry.id,
      level,
      isStored: isEnergyStored(state),
      heightRatio: level / ENERGY_MAX,
    };
  });
}

export function averageEnergy(bars: readonly EnergyBar[]): number | null {
  if (bars.length === 0) return null;
  const total = bars.reduce((sum, bar) => sum + bar.level, 0);
  return Math.round((total / bars.length) * AVERAGE_DECIMALS_FACTOR) / AVERAGE_DECIMALS_FACTOR;
}

export function projectOrder(
  orderedIds: readonly string[],
  liftedId: string,
  targetId: string | null,
): string[] {
  const fromIndex = orderedIds.indexOf(liftedId);
  const toIndex = orderedIds.indexOf(targetId ?? liftedId);
  if (fromIndex === -1 || toIndex === -1) return [...orderedIds];
  return arrayMove([...orderedIds], fromIndex, toIndex);
}

export function isSameOrder(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export interface DroppedOrder {
  readonly from: readonly string[];
  readonly ids: readonly string[];
}

export function selectShownOrder(
  dropped: DroppedOrder | null,
  givenIds: readonly string[],
): readonly string[] {
  if (dropped === null) return givenIds;
  return isSameOrder(dropped.from, givenIds) ? dropped.ids : givenIds;
}

export function arrangeByIds<Row extends { readonly id: string }>(
  rows: readonly Row[],
  orderedIds: readonly string[],
): Row[] {
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return orderedIds.flatMap((id) => {
    const row = rowsById.get(id);
    return row === undefined ? [] : [row];
  });
}

export function selectEnergyBarClass(bar: EnergyBar, liftedId: string | null): string {
  if (bar.id === liftedId) return 'bg-accent';
  return bar.isStored ? 'bg-ink-soft' : 'bg-rule-strong';
}
