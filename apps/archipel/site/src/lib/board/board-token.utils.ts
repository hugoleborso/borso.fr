import type { NumberToken } from '@domain/board/board.types';
import type { Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { projectGround } from './board-tilt.utils';

const LUCKIEST_TOTAL = 7;
const MOST_PIPS = 6;
const HALF = 2;
const HALF_TURN_DEGREES = 180;

// @FollowsBlueprint core-appearance
export function isHotToken(token: NumberToken): boolean {
  return Math.abs(LUCKIEST_TOTAL - token) === 1;
}

export function readTokenInk(token: NumberToken): string {
  return isHotToken(token) ? 'var(--color-token-red)' : 'var(--color-token-ink)';
}

export function listPipCentres(radius: number, token: NumberToken): Point[] {
  const count = MOST_PIPS - Math.abs(LUCKIEST_TOTAL - token);
  const { arc, spacingDegrees } = MARK.token.pips;
  return Array.from({ length: count }, (_, index) => {
    const degrees = (index - (count - 1) / HALF) * spacingDegrees;
    const angle = (degrees * Math.PI) / HALF_TURN_DEGREES;
    return projectGround({
      x: Math.sin(angle) * radius * arc,
      y: Math.cos(angle) * radius * arc,
    });
  });
}
