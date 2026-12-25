import type { JSX } from 'react';
import { selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

interface PageTitleProps {
  readonly title: string;
  readonly className?: string;
}

const CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-display',
  long: 'text-title max-sm:short-screen:text-body max-sm:short-screen:leading-tight sm:text-display',
  longest: 'text-meta sm:text-heading',
};

// @FollowsBlueprint atom-plain
export function PageTitle({ title, className }: PageTitleProps): JSX.Element {
  return (
    <h1
      className={composeClassName(
        'm-0 font-display text-ink wrap-anywhere',
        CLASS_BY_SIZE[selectTitleSize(title)],
        className,
      )}
    >
      {title}
    </h1>
  );
}
