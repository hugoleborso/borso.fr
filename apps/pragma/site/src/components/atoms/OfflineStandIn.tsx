import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';
import { OfflineGlyph } from './OfflineGlyph';

export interface OfflineStandInProps {
  readonly className?: string;
}

const STAND_IN_CLASS =
  'flex min-h-13 w-full items-center justify-center rounded-md bg-sunk text-ink-faint';

// @FollowsBlueprint atom-plain
export function OfflineStandIn({ className }: OfflineStandInProps): JSX.Element {
  return (
    <div className={composeClassName(STAND_IN_CLASS, className)}>
      <OfflineGlyph size="md" />
    </div>
  );
}
