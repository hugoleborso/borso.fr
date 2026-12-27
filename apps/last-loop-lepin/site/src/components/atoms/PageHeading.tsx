import clsx from 'clsx';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';

export type PageHeadingSize = 'large' | 'compact';

const TITLE_CLASS = 'm-0 font-display font-black uppercase leading-[0.92] [overflow-wrap:anywhere]';

const TITLE_CLASS_BY_SIZE: Readonly<Record<PageHeadingSize, Readonly<Record<NameSize, string>>>> = {
  large: {
    regular: 'text-[40px] sm:text-[52px] short:text-[30px]',
    long: 'text-[22px] sm:text-[52px] short:text-[18px]',
  },
  compact: {
    regular: 'text-[28px] short:text-[20px]',
    long: 'text-[18px] sm:text-[28px] short:text-[16px]',
  },
};

interface PageHeadingProps {
  readonly eyebrow?: string;
  readonly title: string;
  readonly size?: PageHeadingSize;
}

// @FollowsBlueprint atom-lookup-variants
export function PageHeading({ eyebrow, title, size = 'large' }: PageHeadingProps) {
  return (
    <header className="flex shrink-0 flex-col gap-1.5 short:gap-0.5">
      {listPresent(eyebrow).map((shown) => (
        <span
          key="eyebrow"
          className="font-mono text-[12px] font-semibold uppercase tracking-[2px]"
        >
          {shown}
        </span>
      ))}
      <h1 className={clsx(TITLE_CLASS, TITLE_CLASS_BY_SIZE[size][selectNameSize(title)])}>
        {title}
      </h1>
    </header>
  );
}
