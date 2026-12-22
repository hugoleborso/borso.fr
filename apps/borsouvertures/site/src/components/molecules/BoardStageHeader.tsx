import type { ReactNode } from 'react';
import { IconButton } from './IconButton';

interface BoardStageHeaderProps {
  exitLabel: string;
  exitIcon: 'chevron-left' | 'close';
  onExit: () => void;
  children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function BoardStageHeader({ exitLabel, exitIcon, onExit, children }: BoardStageHeaderProps) {
  return (
    <header className="flex items-center gap-1 w-full pl-1 pr-4 landscape:px-0">
      <IconButton label={exitLabel} icon={exitIcon} onActivate={onExit} />
      <div className="flex flex-1 items-center gap-3 min-w-0">{children}</div>
    </header>
  );
}
