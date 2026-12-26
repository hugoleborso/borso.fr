import type { ReactNode } from 'react';

export interface ScreenHeaderProps {
  readonly title: string;
  readonly children?: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ScreenHeader({ title, children }: ScreenHeaderProps) {
  return (
    <div className="flex flex-col gap-3 short:gap-0.5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="m-0 font-display text-5xl leading-none short:text-4xl font-normal text-gilt">
          {title}
        </h1>
        {children}
      </div>
      <div
        aria-hidden="true"
        className="h-px bg-linear-to-r from-transparent via-accent to-transparent"
      />
    </div>
  );
}
