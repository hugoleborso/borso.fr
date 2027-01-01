export interface MarkPlace {
  readonly editionSlug: string;
  readonly stationId: string | null;
}

interface MarkedRows {
  readonly punch: { readonly editionSlug: string; readonly runnerSlug: string } | null;
  readonly passage: {
    readonly editionSlug: string;
    readonly runnerSlug: string;
    readonly stationId: string;
  } | null;
}

// @FollowsBlueprint core-view-projection
export function nameMarkedRows(place: MarkPlace, runnerSlug: string | null): MarkedRows {
  if (runnerSlug === null) return { punch: null, passage: null };
  const { editionSlug, stationId } = place;
  if (stationId === null) return { punch: { editionSlug, runnerSlug }, passage: null };
  return { punch: null, passage: { editionSlug, runnerSlug, stationId } };
}

export function isAnyMarkLeaving(marks: {
  readonly isPunching: boolean;
  readonly isPassing: boolean;
}): boolean {
  return marks.isPunching || marks.isPassing;
}

export function isTileHeld(tile: {
  readonly isKeptInPlace: boolean;
  readonly isBeingMarked: boolean;
}): boolean {
  return tile.isKeptInPlace || tile.isBeingMarked;
}

export function isPunchKeyHeld(key: {
  readonly canPunch: boolean;
  readonly isBeingMarked: boolean;
}): boolean {
  return !key.canPunch || key.isBeingMarked;
}
