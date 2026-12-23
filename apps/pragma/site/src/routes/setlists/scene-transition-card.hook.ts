/** @Feature setlists */

import { type Dispatch, type SetStateAction, useState } from 'react';

export interface SceneTransitionCardView {
  readonly isCardInView: boolean;
  readonly attachCard: (card: HTMLElement | null) => (() => void) | undefined;
}

function cardWatchedInto(
  setIsCardInView: Dispatch<SetStateAction<boolean>>,
): SceneTransitionCardView['attachCard'] {
  return (element) => {
    if (element === null || !('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver((entries) => {
      setIsCardInView(entries.some((entry) => entry.isIntersecting));
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setIsCardInView(false);
    };
  };
}

// @FollowsBlueprint hook-stateful-helper
export function useSceneTransitionCard(): SceneTransitionCardView {
  const [isCardInView, setIsCardInView] = useState(false);
  const [attachCard] = useState(() => cardWatchedInto(setIsCardInView));
  return { isCardInView, attachCard };
}
