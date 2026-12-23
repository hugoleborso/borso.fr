export interface TextLine {
  readonly top: number;
  readonly bottom: number;
}

// @FollowsBlueprint core-decision
export function selectWholeLinesHeight(lines: readonly TextLine[], frameHeight: number): number {
  const cutTops = lines.filter((line) => line.bottom > frameHeight).map((line) => line.top);
  const room = Math.max(0, Math.min(frameHeight, ...cutTops));
  const wholeBottoms = lines
    .filter((line) => line.bottom <= frameHeight && line.top < room)
    .map((line) => line.bottom);
  return wholeBottoms.length === 0 ? room : Math.max(...wholeBottoms);
}
