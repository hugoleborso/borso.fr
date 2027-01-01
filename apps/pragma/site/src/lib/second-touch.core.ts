/** @Feature sessions */

const SECOND_TOUCH_MILLISECONDS = 500;

export function isPastSecondTouch(touchedAt: number, leftAt: number): boolean {
  return touchedAt - leftAt >= SECOND_TOUCH_MILLISECONDS;
}

export interface PressEvent {
  readonly type: string;
  readonly detail: number;
}

// @FollowsBlueprint core-decision
export function isRestOfAbsorbedPress(
  { type, detail }: PressEvent,
  isPressAbsorbed: boolean,
): boolean {
  const isKeyPress = type === 'click' && detail === 0;
  return isPressAbsorbed && !isKeyPress;
}
