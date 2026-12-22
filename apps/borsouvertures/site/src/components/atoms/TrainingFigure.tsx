import type { ReactNode } from 'react';

interface TrainingFigureProps {
  value: ReactNode;
  label: string;
}

// @FollowsBlueprint atom-plain
export function TrainingFigure({ value, label }: TrainingFigureProps) {
  return (
    <div className="flex flex-col-reverse justify-end min-w-0">
      <dt className="text-sm font-bold leading-tight">{label}</dt>
      <dd className="text-4xl font-heading font-heavy leading-none tracking-heading tabular-nums">
        {value}
      </dd>
    </div>
  );
}
