import { countSketchesByInspiration } from '@domain/inspiration.core';
import type {
  InspirationDeletionDecision,
  InspirationRow,
  InspirationUsage,
  InspirationView,
  SketchUsingInspiration,
} from './inspirations.types';

function listSketchesOf(usages: readonly InspirationUsage[]): SketchUsingInspiration[] {
  const titleByComposition = new Map(
    usages.map((usage) => [usage.compositionId, usage.compositionTitle]),
  );
  return [...titleByComposition]
    .map(([compositionId, title]) => ({ compositionId, title }))
    .toSorted((first, second) => first.title.localeCompare(second.title));
}

// @FollowsBlueprint core-projection
export function projectInspirationViews(
  rows: readonly InspirationRow[],
  usages: readonly InspirationUsage[],
): InspirationView[] {
  const sketchCounts = countSketchesByInspiration(usages);
  return rows.map((row) => ({ ...row, sketchCount: sketchCounts.get(row.id) ?? 0 }));
}

// @FollowsBlueprint core-decision
export function selectInspirationDeletion(
  usages: readonly InspirationUsage[],
): InspirationDeletionDecision {
  if (usages.length === 0) return { kind: 'free' };
  return { kind: 'inspiration-in-use', sketches: listSketchesOf(usages) };
}
