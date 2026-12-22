import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { IconButton } from './IconButton';

interface ScreenHeaderProps {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly aside?: ReactNode;
}

const LONGEST_TITLE_BESIDE_AN_ASIDE = 18;

// @FollowsBlueprint molecule-presentational
export function ScreenHeader({ title, backLabel, onBack, aside }: ScreenHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2">
      <IconButton concept="ui.back" label={backLabel} tone="paper" onPress={onBack} />
      <h1
        className={clsx(
          'font-display min-w-0 flex-1',
          aside !== undefined && title.length > LONGEST_TITLE_BESIDE_AN_ASIDE
            ? 'line-clamp-2 text-base leading-6 wrap-anywhere'
            : 'text-title truncate leading-8',
        )}
      >
        {title}
      </h1>
      {aside}
    </header>
  );
}
