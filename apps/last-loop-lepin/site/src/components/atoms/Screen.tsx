import clsx from 'clsx';
import type { ReactNode } from 'react';

export type ScreenWidth = 'form' | 'cards' | 'full';

const SCREEN_CLASS = 'mx-auto flex min-h-0 w-full flex-1 flex-col';

const CLASS_BY_WIDTH: Readonly<Record<ScreenWidth, string>> = {
  form: 'max-w-[560px] gap-3 px-5 py-4 short:py-1 short:before:-mb-3 short:before:min-h-0 short:before:shrink-[999] short:before:basis-2 short:after:-mt-3 short:after:min-h-0 short:after:shrink-[999] short:after:basis-2',
  cards: 'max-w-2xl gap-3 px-4 py-4 sm:px-6 short:gap-1.5 short:py-1',
  full: 'gap-3 p-3 sm:px-6 sm:py-4 short:gap-1 short:py-1',
};

interface ScreenProps {
  readonly width?: ScreenWidth;
  readonly testId?: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function Screen({ width = 'form', testId, children }: ScreenProps) {
  return (
    <div className={clsx(SCREEN_CLASS, CLASS_BY_WIDTH[width])} data-testid={testId}>
      {children}
    </div>
  );
}
