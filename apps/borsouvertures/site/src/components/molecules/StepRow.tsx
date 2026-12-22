import type { ReactNode } from 'react';
import type { IconName } from '@/components/atoms/Icon';
import { IconButton } from './IconButton';

export interface StepEnd {
  label: string;
  icon: IconName;
  isDisabled: boolean;
  onActivate: () => void;
}

interface StepRowProps {
  previous: StepEnd;
  next: StepEnd;
  children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function StepRow({ previous, next, children }: StepRowProps) {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <IconButton {...previous} variant="outlined" />
      <div className="flex flex-1 flex-col items-center min-w-0 text-center">{children}</div>
      <IconButton {...next} variant="outlined" />
    </div>
  );
}
