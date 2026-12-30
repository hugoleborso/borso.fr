/** @Feature sessions */

import { isPastSecondTouch, isRestOfAbsorbedPress } from './second-touch.core';

const EVENTS_AFTER_THE_PRESS = ['mousedown', 'pointerup', 'mouseup', 'click'] as const;

function absorb(event: Event): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

// @FollowsBlueprint injected-browser-api
export function absorbSecondTouch(page: Window): void {
  const absorption = new AbortController();
  const options = { capture: true, signal: absorption.signal };
  const leftAt = page.performance.now();
  let isPressAbsorbed = false;

  const absorbPress = (event: PointerEvent): void => {
    const isHalfSecondOver = isPastSecondTouch(event.timeStamp, leftAt);
    if (isHalfSecondOver) {
      absorption.abort();
      return;
    }
    isPressAbsorbed = true;
    absorb(event);
  };
  const absorbRestOfPress = (event: MouseEvent): void => {
    const isAbsorbed = isRestOfAbsorbedPress(event, isPressAbsorbed);
    if (!isAbsorbed) return;
    absorb(event);
    isPressAbsorbed = event.type !== 'click';
  };

  page.addEventListener('pointerdown', absorbPress, options);
  for (const eventName of EVENTS_AFTER_THE_PRESS) {
    page.addEventListener(eventName, absorbRestOfPress, options);
  }
}
