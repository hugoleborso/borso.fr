import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';

export interface StationRingProps {
  readonly borderClassName: string;
  readonly isMarked: boolean;
}

// @FollowsBlueprint atom-plain
export function StationRing({ borderClassName, isMarked }: StationRingProps): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="relative flex items-center justify-center w-11 h-11 shrink-0"
    >
      <span
        data-station-ring=""
        className={composeClassName(
          'w-[22px] h-[22px] rounded-full border-[3px] bg-surface',
          borderClassName,
          isMarked ? 'ring-2 ring-meander-now ring-offset-2 ring-offset-surface' : '',
        )}
      />
    </span>
  );
}
