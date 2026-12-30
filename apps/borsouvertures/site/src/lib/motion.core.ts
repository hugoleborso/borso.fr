export interface MotionBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MotionFlight {
  shiftX: number;
  shiftY: number;
}

const DURATION_PATTERN = /^([\d.]+)(m?)s$/;
const MILLISECONDS_PER_SECOND = 1000;
const HALF = 0.5;
const EASE_OUT_POWER = 3;

export function isMotionOver(progress: number): boolean {
  return progress >= 1;
}

// @FollowsBlueprint core-parse-untrusted
export function parseDuration(text: string): number {
  const match = DURATION_PATTERN.exec(text.trim());
  if (match === null) return 0;
  return Math.round(Number(match[1]) * (match[2] === 'm' ? 1 : MILLISECONDS_PER_SECOND));
}

export function selectFlight(from: MotionBox, target: MotionBox): MotionFlight {
  return {
    shiftX: target.left + target.width * HALF - (from.left + from.width * HALF),
    shiftY: target.top + target.height * HALF - (from.top + from.height * HALF),
  };
}

export function selectCountedValue(from: number, final: number, progress: number): number {
  const elapsedShare = Math.min(1, Math.max(0, progress));
  const easedShare = 1 - (1 - elapsedShare) ** EASE_OUT_POWER;
  return Math.round(from + (final - from) * easedShare);
}

export interface CountUpFacts {
  from: number;
  to: number;
  isAnimatable: boolean;
}

export function isCountUpDrawn({ from, to, isAnimatable }: CountUpFacts): boolean {
  return isAnimatable && from !== to;
}
