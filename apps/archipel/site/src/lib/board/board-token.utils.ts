import type { NumberToken } from '@domain/board/board.types';
import type { Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';

export interface TokenLook {
  readonly shadowDrop: number;
  readonly shadowOpacity: number;
  readonly stroke: number;
  readonly strokeOpacity: number;
  readonly font: number;
  readonly face: string;
  readonly ink: string;
  readonly side: string | null;
}

const LUCKIEST_TOTAL = 7;
const MOST_PIPS = 6;
const PIP_SPACING_IN_RADII = 0.22;
const PIP_DROP_IN_RADII = 0.6;
const HALF = 2;

const QUIET_LOOK: Omit<TokenLook, 'font'> = {
  shadowDrop: MARK.token.quietShadowDrop,
  shadowOpacity: MARK.token.quietShadowOpacity,
  stroke: MARK.token.quietStroke,
  strokeOpacity: MARK.token.quietStrokeOpacity,
  face: 'var(--color-token-face)',
  ink: 'var(--color-token-ink)',
  side: null,
};

const HOT_LOOK: Omit<TokenLook, 'font'> = {
  shadowDrop: MARK.token.hotShadowDrop,
  shadowOpacity: MARK.token.hotShadowOpacity,
  stroke: MARK.token.hotStroke,
  strokeOpacity: MARK.token.hotStrokeOpacity,
  face: 'var(--color-token-face)',
  ink: 'var(--color-token-red)',
  side: 'var(--color-sand-deep)',
};

// @FollowsBlueprint core-appearance
export function isHotToken(token: NumberToken): boolean {
  return Math.abs(LUCKIEST_TOTAL - token) === 1;
}

export function listPipCentres(centre: Point, radius: number, token: NumberToken): Point[] {
  const count = MOST_PIPS - Math.abs(LUCKIEST_TOTAL - token);
  return Array.from({ length: count }, (_, index) => ({
    x: centre.x + (index - (count - 1) / HALF) * radius * PIP_SPACING_IN_RADII,
    y: centre.y + radius * PIP_DROP_IN_RADII,
  }));
}

export function readTokenLook(token: NumberToken): TokenLook {
  const isWide = token > MARK.token.widestSingleDigit;
  const isHot = isHotToken(token);
  const fonts = isHot
    ? { narrow: MARK.token.hotFont, wide: MARK.token.hotWideFont }
    : { narrow: MARK.token.font, wide: MARK.token.wideFont };
  return { ...(isHot ? HOT_LOOK : QUIET_LOOK), font: isWide ? fonts.wide : fonts.narrow };
}
