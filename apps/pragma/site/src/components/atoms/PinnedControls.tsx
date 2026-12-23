import type { JSX, ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface PinnedControlsProps {
  readonly area: HTMLElement | null;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function PinnedControls({ area, children }: PinnedControlsProps): JSX.Element {
  const controls = <div className="mt-2 flex flex-col gap-2">{children}</div>;
  return area === null ? controls : <>{createPortal(controls, area)}</>;
}
