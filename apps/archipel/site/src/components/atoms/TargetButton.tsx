import type { ReactNode } from 'react';

interface TargetButtonProps {
  readonly label: string;
  readonly spotKey: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TargetButton({ label, spotKey, children }: TargetButtonProps) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      className="cursor-pointer outline-none focus-visible:brightness-125"
      data-spot-key={spotKey}
    >
      {children}
    </g>
  );
}
