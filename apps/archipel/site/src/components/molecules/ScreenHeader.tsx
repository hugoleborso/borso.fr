import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { IconButton } from './IconButton';
import { selectTitleFit, type TitleFit } from './screen-title.core';

const CLASS_BY_TITLE_FIT: Readonly<Record<TitleFit, string>> = {
  'one-line': 'text-title truncate leading-8',
  'two-lines': 'line-clamp-2 text-xl font-semibold leading-6 wrap-anywhere',
  'three-lines': 'line-clamp-3 text-sm font-semibold leading-4 wrap-anywhere',
  'four-lines': 'line-clamp-4 text-xs font-semibold leading-3 wrap-anywhere',
};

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
          CLASS_BY_TITLE_FIT[selectTitleFit(title, aside !== undefined)],
        )}
      >
        {title}
      </h1>
      {aside}
    </header>
  );
}
