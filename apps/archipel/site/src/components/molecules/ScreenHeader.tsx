import type { ReactNode } from 'react';
import { IconButton } from './IconButton';

interface ScreenHeaderProps {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly aside?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ScreenHeader({ title, backLabel, onBack, aside }: ScreenHeaderProps) {
  return (
    <header className="flex min-h-14 shrink-0 items-center gap-3">
      <IconButton concept="ui.back" label={backLabel} onPress={onBack} />
      <h1 className="font-display min-w-0 flex-1 truncate text-2xl">{title}</h1>
      {aside}
    </header>
  );
}
