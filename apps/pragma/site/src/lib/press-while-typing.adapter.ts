/** @Feature shell */

export const PRESS_WHILE_TYPING_ATTRIBUTE = 'data-press-while-typing';
export const CLICK_FOLLOWS_WITHIN_MS = 400;

const IN_CAPTURE: AddEventListenerOptions = { capture: true };
const FOCUSED_FIELD_SELECTOR = 'input:focus, textarea:focus, [contenteditable="true"]:focus';

/** @DependsOnExternal browser-pointer-events */
// @FollowsBlueprint injected-browser-api
export function holdLayoutThroughPress(host: Window = window): void {
  const { document } = host;
  let release: number | undefined;
  const letGo = (): void => {
    host.clearTimeout(release);
    document.documentElement.removeAttribute(PRESS_WHILE_TYPING_ATTRIBUTE);
  };
  const hold = (): void => {
    letGo();
    const isTyping = document.querySelector(FOCUSED_FIELD_SELECTOR) !== null;
    if (isTyping) document.documentElement.toggleAttribute(PRESS_WHILE_TYPING_ATTRIBUTE, true);
  };
  const letGoWithoutClick = (): void => {
    release = host.setTimeout(letGo, CLICK_FOLLOWS_WITHIN_MS);
  };
  document.addEventListener('pointerdown', hold, IN_CAPTURE);
  document.addEventListener('pointerup', letGoWithoutClick, IN_CAPTURE);
  document.addEventListener('pointercancel', letGo, IN_CAPTURE);
  document.addEventListener('click', letGo, IN_CAPTURE);
}
