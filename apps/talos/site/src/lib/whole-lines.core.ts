export interface TextLine {
  readonly top: number;
  readonly bottom: number;
}

const ROUNDING_TOLERANCE_PX = 1;

export interface TextRoom {
  readonly contentHeight: number;
  readonly frameHeight: number;
  readonly hintHeight: number;
}

export function isTextClipped({ contentHeight, frameHeight, hintHeight }: TextRoom): boolean {
  return contentHeight > frameHeight + hintHeight + ROUNDING_TOLERANCE_PX;
}

export function isWiderThanItsFrame(
  box: Readonly<Record<'scrollWidth' | 'clientWidth', number>>,
): boolean {
  return box.scrollWidth > box.clientWidth;
}

export function isBelowTheCut(firstLine: TextLine | undefined, shownHeight: number): boolean {
  return firstLine !== undefined && firstLine.bottom > shownHeight;
}

// @FollowsBlueprint core-decision
export function selectWholeLinesHeight(
  lines: readonly TextLine[],
  boxBottoms: readonly number[],
  frameHeight: number,
): number {
  const cutTops = lines.filter((line) => line.bottom > frameHeight).map((line) => line.top);
  const room = Math.max(0, Math.min(frameHeight, ...cutTops));
  const bottoms = [...lines.map((line) => line.bottom), ...boxBottoms];
  const wholeBottoms = bottoms.filter((bottom) => bottom <= room);
  return wholeBottoms.length === 0 ? room : Math.max(...wholeBottoms);
}
