import type { ReactNode } from 'react';

export interface ShipWindowProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ShipWindow({ children }: ShipWindowProps) {
  return (
    <div className="flex min-h-35 flex-1 flex-col px-1.25">
      <div className="ship-window relative flex min-h-0 flex-col rounded-window p-3.25">
        <div className="ship-window-opening relative flex min-h-0 flex-col overflow-hidden rounded-window-opening">
          {children}
          <span className="ship-window-glass pointer-events-none absolute inset-0" />
        </div>
      </div>
    </div>
  );
}
