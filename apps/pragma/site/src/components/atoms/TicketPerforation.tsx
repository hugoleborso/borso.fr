import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';

const NOTCH_CLASS =
  'absolute size-4.5 rotate-45 rounded-full border-2 border-transparent bg-paper bg-clip-padding';
const PERFORATION_DOTS_CLASS =
  'absolute bg-radial-[circle] from-rule-strong from-[1.7px] to-transparent to-[2.1px]';

// @FollowsBlueprint atom-plain
export function VerticalPerforation(): JSX.Element {
  return (
    <div aria-hidden="true" className="absolute inset-y-0 left-0 z-1 hidden w-0 ticket-split:block">
      <div
        className={composeClassName(NOTCH_CLASS, '-top-2.5 -left-2.25 border-r-ink border-b-ink')}
      />
      <div
        className={composeClassName(
          NOTCH_CLASS,
          '-bottom-2.5 -left-2.25 border-t-ink border-l-ink',
        )}
      />
      <div
        className={composeClassName(
          PERFORATION_DOTS_CLASS,
          'inset-y-3.5 -left-0.5 w-1 bg-size-[4px_9px] bg-top bg-repeat-y',
        )}
      />
    </div>
  );
}

// @FollowsBlueprint atom-plain
export function HorizontalPerforation(): JSX.Element {
  return (
    <div aria-hidden="true" className="relative z-1 h-0 ticket-split:hidden">
      <div
        className={composeClassName(NOTCH_CLASS, '-top-2.25 -left-2.5 border-t-ink border-r-ink')}
      />
      <div
        className={composeClassName(NOTCH_CLASS, '-top-2.25 -right-2.5 border-b-ink border-l-ink')}
      />
      <div
        className={composeClassName(
          PERFORATION_DOTS_CLASS,
          'inset-x-3.5 -top-0.5 h-1 bg-size-[9px_4px] bg-left bg-repeat-x',
        )}
      />
    </div>
  );
}
