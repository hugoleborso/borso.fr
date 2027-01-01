import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface TableColumnProps {
  readonly children: ReactNode;
  readonly isTall: boolean;
  readonly revision: number;
}

// @FollowsBlueprint atom-plain
export function TableColumn({ children, isTall, revision }: TableColumnProps) {
  return (
    <div
      className={clsx(
        'flex h-full min-h-135 with-offer:min-h-124 shrink-0 flex-col gap-1 p-1 pb-[max(env(safe-area-inset-bottom),0.5rem)] short:max-lg:gap-0.5 short:max-lg:pt-0.5 sm:mx-auto sm:w-full sm:max-w-lg lg:max-w-none lg:flex-row-reverse [--sheet-width:32rem]',
        { 'narrow:min-h-152': isTall },
      )}
      data-revision={revision}
    >
      {children}
    </div>
  );
}
