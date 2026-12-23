import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { IconButton } from './IconButton';
import { selectTitleClass } from './screen-title.core';

interface ScreenHeaderProps {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly aside?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ScreenHeader({ title, backLabel, onBack, aside }: ScreenHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2">
      <IconButton concept="ui.back" label={backLabel} tone="paper" onPress={onBack} />
      <h1
        className={clsx(
          'font-display min-w-0 flex-1',
          selectTitleClass(title.length, aside !== undefined),
        )}
      >
        {title}
      </h1>
      {aside}
    </header>
  );
}
