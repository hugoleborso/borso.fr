/** @Feature sessions */

import { focusFirstField } from './modal-dialog.adapter';

export interface MovableHost {
  readonly element: HTMLElement;
  readonly settleIn: (slot: HTMLElement | null) => void;
}

const BOXLESS_CLASS = 'contents';

/** @DependsOnExternal browser-dom */
// @FollowsBlueprint ref-callback-browser-api
export function createMovableHost(): MovableHost {
  const element = document.createElement('div');
  element.className = BOXLESS_CLASS;
  return {
    element,
    settleIn: (slot) => {
      const previousSlot = element.parentElement;
      if (slot === null || slot === previousSlot) return;
      slot.append(element);
      if (previousSlot !== null) focusFirstField(element);
    },
  };
}
