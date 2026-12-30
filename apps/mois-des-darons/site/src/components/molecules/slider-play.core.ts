export interface SliderStep {
  readonly position: number;
  readonly isOver: boolean;
}

// @FollowsBlueprint core-decision
export function playNextPosition(reached: number, lastPosition: number): SliderStep {
  const position = reached + 1;
  return { position, isOver: position >= lastPosition };
}
