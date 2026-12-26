import type { SeriesFocus } from './chart-drawing.types';

// @FollowsBlueprint core-decision
export function selectFadeClass(focus: SeriesFocus | null, key: string): string {
  const isFaded = focus !== null && focus.focusedKey !== null && focus.focusedKey !== key;
  return isFaded ? 'opacity-15' : '';
}
