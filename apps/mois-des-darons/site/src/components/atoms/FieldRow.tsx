import type { ReactNode } from 'react';

interface FieldRowProps {
  readonly label: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function FieldRow({ label, children }: FieldRowProps) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="w-28 shrink-0 text-[0.9375rem] leading-tight font-bold">{label}</span>
      {children}
    </div>
  );
}
