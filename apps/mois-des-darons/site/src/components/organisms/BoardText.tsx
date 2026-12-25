/** @Feature boards */

import { PosterText } from '../atoms/PosterText';
import { keepWordsWhole } from './board-tile.core';
import type { DrawingProps } from './board-drawing.types';

// @FollowsBlueprint organism-presentational
export function BoardText({ component: { text, isPoster } }: DrawingProps<'text'>) {
  return <PosterText variant={isPoster ? 'poster' : 'plain'}>{keepWordsWhole(text)}</PosterText>;
}
