export interface ForcePoint {
  readonly id: string;
  readonly x?: number;
  readonly y?: number;
}

export interface ClearZone {
  readonly shownIds: ReadonlySet<string>;
  readonly radius: number;
}

export interface Push {
  readonly vx: number;
  readonly vy: number;
}

export interface PinnedPosition {
  readonly fx: number | undefined;
  readonly fy: number | undefined;
  readonly x: number | undefined;
  readonly y: number | undefined;
}

export interface ConfigurableLinkForce {
  distance: (distance: number) => unknown;
}

export interface ConfigurableChargeForce {
  strength: (strength: number) => unknown;
}

const CLEARING_STRENGTH = 0.5;
const NO_PUSH: Push = { vx: 0, vy: 0 };

// @FollowsBlueprint core-view-projection
export function isConfigurableLinkForce(force: unknown): force is ConfigurableLinkForce {
  return typeof force === 'function' && 'distance' in force && typeof force.distance === 'function';
}

export function isConfigurableChargeForce(force: unknown): force is ConfigurableChargeForce {
  return typeof force === 'function' && 'strength' in force && typeof force.strength === 'function';
}

export function computeClearingPush(point: ForcePoint, zone: ClearZone, alpha: number): Push {
  if (zone.shownIds.has(point.id) || point.x === undefined || point.y === undefined) {
    return NO_PUSH;
  }
  const distance = Math.hypot(point.x, point.y) || 1;
  if (distance >= zone.radius) return NO_PUSH;
  const push = ((zone.radius - distance) / distance) * alpha * CLEARING_STRENGTH;
  return { vx: point.x * push, vy: point.y * push };
}

export function readEndId(end: string | { readonly id: string }): string {
  return typeof end === 'string' ? end : end.id;
}

export function selectPinnedPosition(
  point: ForcePoint,
  centreId: string | null,
  placeById: ReadonlyMap<string, { readonly x: number; readonly y: number }>,
): PinnedPosition {
  const place = point.id === centreId ? { x: 0, y: 0 } : placeById.get(point.id);
  return { fx: place?.x, fy: place?.y, x: place?.x ?? point.x, y: place?.y ?? point.y };
}
