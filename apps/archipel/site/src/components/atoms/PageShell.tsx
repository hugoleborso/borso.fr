import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface PageShellProps {
  readonly children: ReactNode;
  readonly isScrollable?: boolean;
  readonly canTighten?: boolean;
}

// @FollowsBlueprint atom-plain
export function PageShell({ children, isScrollable = false, canTighten = false }: PageShellProps) {
  return (
    <div
      data-page-shell
      data-tightens={canTighten ? '' : undefined}
      className={clsx(
        'in-data-[surface=table]:bg-paper text-ink pb-safe-gap relative flex flex-col gap-[5px] px-2 pt-[3px] sm:mx-auto sm:w-full sm:max-w-md',
        isScrollable ? 'min-h-full shrink-0' : 'h-full min-h-118 shrink-0',
        { 'short:gap-[3px]': canTighten },
      )}
    >
      {children}
    </div>
  );
}
