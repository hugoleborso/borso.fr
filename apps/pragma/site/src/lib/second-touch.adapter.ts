/** @Feature sessions */

const SECOND_TOUCH_MILLISECONDS = 500;
const EVENTS_AFTER_THE_PRESS = ['mousedown', 'pointerup', 'mouseup', 'click'] as const;

function absorb(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// @FollowsBlueprint injected-browser-api
export function absorbSecondTouch(page: Window): void {
  const absorption = new AbortController();
  const options = { capture: true, signal: absorption.signal };
  let isHalfSecondOver = false;
  let isPressAbsorbed = false;

  const absorbPress = (event: PointerEvent): void => {
    if (isHalfSecondOver) {
      absorption.abort();
      return;
    }
    isPressAbsorbed = true;
    absorb(event);
  };
  const absorbRestOfPress = (event: MouseEvent): void => {
    const isKeyPress = event.type === 'click' && event.detail === 0;
    if (!isPressAbsorbed || isKeyPress) return;
    absorb(event);
    if (event.type !== 'click') return;
    isPressAbsorbed = false;
    if (isHalfSecondOver) absorption.abort();
  };

  page.addEventListener('pointerdown', absorbPress, options);
  for (const eventName of EVENTS_AFTER_THE_PRESS) {
    page.addEventListener(eventName, absorbRestOfPress, options);
  }
  page.setTimeout(() => {
    isHalfSecondOver = true;
    if (!isPressAbsorbed) absorption.abort();
  }, SECOND_TOUCH_MILLISECONDS);
}
