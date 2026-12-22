import type { KeyboardEvent, ReactNode } from 'react';
import { isActivationKey } from '@site/lib/board/board-targets.core';

interface TargetButtonProps {
  readonly label: string;
  readonly onActivate: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TargetButton({ label, onActivate, children }: TargetButtonProps) {
  const activateOnKey = (event: KeyboardEvent<SVGGElement>) => {
    const isActivation = isActivationKey(event.key);
    if (!isActivation) return;
    event.preventDefault();
    onActivate();
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={activateOnKey}
      className="cursor-pointer outline-none focus-visible:brightness-125"
    >
      {children}
    </g>
  );
}
