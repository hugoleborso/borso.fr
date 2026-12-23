export interface TextLine {
  readonly top: number;
  readonly bottom: number;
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
