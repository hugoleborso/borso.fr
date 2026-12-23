/** @DependsOnExternal browser-events */
/** @Feature live-invalidation */

import { debounce } from './debounce.utils';
import { isScreenHeldAwake } from './scene-wake-lock.adapter';

export const ABSENCE_DELAY_MS = 540_000;
const GESTURES = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll'] as const;
const VISIBILITY_CHANGE_EVENT = 'visibilitychange';

export interface PresenceHost extends EventTarget {
  readonly document: Pick<Document, 'addEventListener'>;
}

export interface MemberPresence {
  readonly isPresent: () => boolean;
  readonly onChange: (listener: () => void) => void;
}

// @FollowsBlueprint injected-browser-api
export function watchMemberPresence(
  host: PresenceHost = window,
  isWatchedHandsFree: () => boolean = isScreenHeldAwake,
): MemberPresence {
  const listeners: (() => void)[] = [];
  let isPresent = true;

  const change = (isNowPresent: boolean): void => {
    if (isPresent === isNowPresent) return;
    isPresent = isNowPresent;
    for (const listener of listeners) listener();
  };
  const leaveLater = debounce(() => {
    const isHandsFree = isWatchedHandsFree();
    if (isHandsFree) {
      leaveLater();
      return;
    }
    change(false);
  }, ABSENCE_DELAY_MS);
  const noteGesture = (): void => {
    leaveLater();
    change(true);
  };

  for (const gesture of GESTURES) {
    host.addEventListener(gesture, noteGesture, { capture: true, passive: true });
  }
  host.document.addEventListener(VISIBILITY_CHANGE_EVENT, noteGesture);
  leaveLater();

  return {
    isPresent: () => isPresent,
    onChange: (listener) => {
      listeners.push(listener);
    },
  };
}
