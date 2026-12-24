import type { JSX, ReactNode } from 'react';

export interface ViewerTextProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ViewerText({ children }: ViewerTextProps): JSX.Element {
  return (
    <div
      data-text-viewer=""
      // eslint-disable-next-line borso/no-vertical-scroll-container -- the dedicated text viewer of docs/standards/05-frontend-architecture.md, which holds one long text opened on purpose.
      className="min-h-0 flex-auto overflow-y-auto overscroll-contain"
    >
      {children}
    </div>
  );
}
