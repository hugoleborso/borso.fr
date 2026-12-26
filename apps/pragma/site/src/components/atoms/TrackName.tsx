import type { JSX } from 'react';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';
import { RecordName } from './RecordName';

export interface TrackNameProps {
  readonly title: string;
  readonly artist: string;
}

const TITLE_CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-title leading-tight low-phone:text-body',
  long: 'text-body leading-tight low-phone:text-meta low-phone:leading-tight',
  longest: 'text-meta low-phone:leading-tight',
};

// @FollowsBlueprint atom-plain
export function TrackName({ title, artist }: TrackNameProps): JSX.Element {
  return (
    <span className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
      <RecordName
        name={title}
        className={composeClassName('font-display', TITLE_CLASS_BY_SIZE[selectTitleSize(title)])}
      />
      <RecordName
        name={artist}
        keptLines="one"
        className="text-meta text-ink-soft low-phone:leading-tight"
      />
    </span>
  );
}
