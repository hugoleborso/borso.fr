import type { JSX } from 'react';
import { isExtremeName, selectTitleSize, type TitleSize } from '../../lib/title-size.utils';
import { composeClassName } from './class-name.utils';

interface PageTitleProps {
  readonly title: string;
  readonly className?: string;
  readonly isSmallerOnLowPhone?: boolean;
}

const CLASS_BY_SIZE: Readonly<Record<TitleSize, string>> = {
  regular: 'text-display',
  long: 'text-title max-sm:short-screen:text-body max-sm:short-screen:leading-tight sm:text-display',
  longest: 'text-meta sm:text-heading',
};

// @FollowsBlueprint atom-plain
export function PageTitle({
  title,
  className,
  isSmallerOnLowPhone = false,
}: PageTitleProps): JSX.Element {
  const size = selectTitleSize(title);
  return (
    <h1
      className={composeClassName(
        'm-0 font-display text-ink wrap-anywhere',
        CLASS_BY_SIZE[size],
        isSmallerOnLowPhone && size === 'regular' && 'low-phone:text-heading',
        size === 'regular' &&
          'low-phone-with-strip:text-title low-phone-with-strip:tracking-[-0.03em]',
        size !== 'regular' && 'low-phone:line-clamp-2',
        isExtremeName(title) && 'max-sm:compact-screen:line-clamp-2',
        className,
      )}
      title={title}
    >
      {title}
    </h1>
  );
}
