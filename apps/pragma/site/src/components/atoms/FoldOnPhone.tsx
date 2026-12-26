/** @Feature shell */

import type { JSX, ReactNode } from 'react';
import { composeClassName } from './class-name.utils';

export interface FoldOnPhoneProps {
  readonly isFolded: boolean | undefined;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function FoldOnPhone({ isFolded, className, children }: FoldOnPhoneProps): JSX.Element {
  if (isFolded === undefined) return <>{children}</>;
  return (
    <div
      data-folded={isFolded}
      className={composeClassName(
        'grid grid-rows-[1fr] transition-[grid-template-rows,opacity,visibility] duration-200 motion-reduce:transition-none',
        isFolded && 'max-sm:invisible max-sm:grid-rows-[0fr] max-sm:opacity-0',
        className,
      )}
    >
      <div className={composeClassName('min-h-0 min-w-0', isFolded && 'max-sm:overflow-hidden')}>
        {children}
      </div>
    </div>
  );
}
