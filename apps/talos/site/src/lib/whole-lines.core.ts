export interface TextLine {
  readonly top: number;
  readonly bottom: number;
}

// @FollowsBlueprint core-decision
export function selectWholeLinesHeight(lines: readonly TextLine[], frameHeight: number): number {
  const cutTops = lines.filter((line) => line.bottom > frameHeight).map((line) => line.top);
  return Math.max(0, Math.min(frameHeight, ...cutTops));
}
