import type { ReactNode } from 'react';
import { reserveRoomForPageHeader } from '../../lib/page-header-room.adapter';
import { composeClassName } from '../atoms/class-name.utils';

export interface PinnedHeaderProps {
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

export const PINNED_HEADER_CLASS =
  'fixed inset-x-0 top-(--failure-notice-height,0px) z-20 border-b border-rule bg-paper px-4 ' +
  'pt-[calc(0.5rem+env(safe-area-inset-top))] pb-3 sm:px-9 ' +
  'lg:sticky lg:inset-x-auto lg:-mx-9 lg:-mt-[calc(0.5rem+env(safe-area-inset-top))] lg:mb-5 ' +
  'has-[[data-page-header-children]_[role=tablist]]:border-b-0';

// @FollowsBlueprint molecule-presentational
export function PinnedHeader({ className, children }: PinnedHeaderProps): JSX.Element {
  return (
    <header
      ref={reserveRoomForPageHeader}
      data-page-header
      className={composeClassName(PINNED_HEADER_CLASS, className)}
    >
      {children}
    </header>
  );
}
