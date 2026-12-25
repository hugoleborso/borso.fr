import { useEffect } from 'react';

const PRESS_EVENT = 'pointerdown';

// @FollowsBlueprint hook-escape-key-by-reader
export function useOutsidePress(surface: string, onOutside: () => void): void {
  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the document's pointer, whose press outside the surface reaches no handler of this tree, and the listener has to go with the surface
  useEffect(() => {
    const readPress = ({ target }: Event) => {
      const isInside = target instanceof Element && target.closest(surface) !== null;
      if (!isInside) onOutside();
    };
    document.addEventListener(PRESS_EVENT, readPress);
    return () => {
      document.removeEventListener(PRESS_EVENT, readPress);
    };
  }, [surface, onOutside]);
}
