import type { ReactNode } from 'react';
import { type DimStrength, DismissLayer, type DismissLayerReach } from './DismissLayer';

interface SheetPanelProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly dim: DimStrength;
  readonly reach?: DismissLayerReach;
  readonly onDismiss?: () => void;
}

const PANEL_CLASS_BY_REACH = {
  parent: 'absolute inset-0 z-30 flex flex-col justify-end',
  screen: 'fixed inset-0 z-30 flex flex-col justify-end',
} as const satisfies Record<DismissLayerReach, string>;

// @FollowsBlueprint atom-plain
export function SheetPanel({ children, label, dim, reach = 'parent', onDismiss }: SheetPanelProps) {
  return (
    <div
      className={PANEL_CLASS_BY_REACH[reach]}
      data-sheet-reach={reach === 'screen' ? reach : undefined}
    >
      <DismissLayer tone={dim} reach={reach} onDismiss={onDismiss ?? null} />
      <section
        role="dialog"
        aria-label={label}
        // eslint-disable-next-line borso/no-vertical-scroll-container -- holds a phone shorter than 667 px, where a sheet that fits at 375 by 667 would lose its last button
        className="bg-parchment shadow-sheet animate-sheet-up relative flex max-h-[85%] flex-col sm:mx-auto sm:w-full sm:max-w-md gap-3 overflow-y-auto rounded-t-2xl px-3 pt-2 pb-safe"
      >
        <span className="bg-parchment-edge/40 mx-auto h-1 w-12 shrink-0 rounded-full" />
        {children}
        <span className="h-2 shrink-0" />
      </section>
    </div>
  );
}
