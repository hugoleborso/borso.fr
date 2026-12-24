/** @Feature sessions */

const SECOND_TOUCH_MILLISECONDS = 500;
const TOUCH_EVENTS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'] as const;

function absorb(event: MouseEvent): void {
  const isPressedWithoutPointer = event.type === 'click' && event.detail === 0;
  if (isPressedWithoutPointer) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

// @FollowsBlueprint ref-callback-browser-api
export function absorbSecondTouch(): void {
  const absorption = new AbortController();
  for (const eventName of TOUCH_EVENTS) {
    window.addEventListener(eventName, absorb, { capture: true, signal: absorption.signal });
  }
  setTimeout(() => absorption.abort(), SECOND_TOUCH_MILLISECONDS);
}
