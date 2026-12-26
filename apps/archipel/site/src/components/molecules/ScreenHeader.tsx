import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { IconButton } from './IconButton';
import { selectTitleFit, type TitleFit } from './screen-title.core';

const CLASS_BY_TITLE_FIT: Readonly<Record<TitleFit, string>> = {
  'one-line': 'text-title leading-8 wrap-anywhere',
  'two-lines': 'text-xl font-semibold leading-6 wrap-anywhere',
  'three-lines': 'text-sm font-semibold leading-4 wrap-anywhere',
  'four-lines': 'text-xs font-semibold leading-3 wrap-anywhere',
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
    <header className="flex min-h-12 short:in-data-tightens:min-h-11 shrink-0 items-center gap-2">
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
