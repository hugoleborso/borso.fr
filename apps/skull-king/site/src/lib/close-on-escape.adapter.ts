import { isEscapeKey } from './escape-key.core';

// @FollowsBlueprint ref-callback-browser-api
export function closeOnEscape(onClose: () => void): (node: HTMLElement | null) => () => void {
  const closeWhenEscapeIsPressed = (event: KeyboardEvent) => {
    const isEscape = isEscapeKey(event.key);
    if (isEscape) onClose();
  };
  return (node) => {
    node?.ownerDocument.addEventListener('keydown', closeWhenEscapeIsPressed);
    return () => node?.ownerDocument.removeEventListener('keydown', closeWhenEscapeIsPressed);
  };
}
