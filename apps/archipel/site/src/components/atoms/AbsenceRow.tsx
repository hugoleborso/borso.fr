import type { ReactNode } from 'react';

interface AbsenceRowProps {
  readonly label: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function AbsenceRow({ label, children }: AbsenceRowProps) {
  return (
    <li className="bg-pale rounded-tile flex min-h-12 items-center justify-between gap-3 px-3.5 py-1.5 short:py-1 font-semibold">
      <span className="shrink-0">{label}</span>
      <span className="digits flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-2 text-xl">
        {children}
      </span>
    </li>
  );
}
