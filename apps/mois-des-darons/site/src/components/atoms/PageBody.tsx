import type { ReactNode } from 'react';

interface PageBodyProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function PageBody({ children }: PageBodyProps) {
  return (
    <div className="mx-auto flex w-full max-w-360 flex-auto flex-col lg:px-10 lg:pb-8">
      {children}
    </div>
  );
}
