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

const DURATION_PATTERN = /^([\d.]+)(ms|s)$/;
const MILLISECONDS_BY_UNIT: Readonly<Record<string, number>> = { ms: 1, s: 1000 };
const HALF = 0.5;
const EASE_OUT_POWER = 3;

export function isMotionOver(progress: number): boolean {
  return progress >= 1;
}

// @FollowsBlueprint core-parse-untrusted
export function parseDuration(text: string): number {
  const [, amount, unit = ''] = DURATION_PATTERN.exec(text.trim()) ?? [];
  return Math.round(Number(amount ?? 0) * (MILLISECONDS_BY_UNIT[unit] ?? 0));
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
