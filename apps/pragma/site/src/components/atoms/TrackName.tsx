import type { JSX } from 'react';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

export interface TrackNameProps {
  readonly title: string;
  readonly artist: string;
}

const TITLE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-title leading-tight',
  long: 'text-body leading-tight',
  longest: 'text-meta',
};

// @FollowsBlueprint atom-plain
export function TrackName({ title, artist }: TrackNameProps): JSX.Element {
  return (
    <span className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
      <span
        className={composeClassName(
          'font-display break-words',
          TITLE_CLASS_BY_SIZE[selectTitleSize(title)],
        )}
      >
        {title}
      </span>
      <span className="text-meta break-words text-ink-soft">{artist}</span>
    </span>
  );
}
