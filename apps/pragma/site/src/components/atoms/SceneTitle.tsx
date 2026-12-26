import type { JSX } from 'react';
import { isExtremeName, selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

interface SceneTitleProps {
  readonly title: string;
}

const CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-stage-title sm:text-stage-hero sm:phone-landscape:text-title',
  long: 'text-title sm:text-stage-hero sm:phone-landscape:text-title',
  longest: 'text-meta sm:text-title sm:phone-landscape:text-meta',
};

// @FollowsBlueprint atom-plain
export function SceneTitle({ title }: SceneTitleProps): JSX.Element {
  return (
    <h2
      title={title}
      className={composeClassName(
        'm-0 font-display break-words text-stage-ink phone-landscape:line-clamp-2',
        CLASS_BY_SIZE[selectTitleSize(title)],
        isExtremeName(title) && 'line-clamp-2',
      )}
    >
      {title}
    </h2>
  );
}
