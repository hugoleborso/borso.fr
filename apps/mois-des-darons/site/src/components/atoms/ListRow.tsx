import { clsx } from 'clsx';
import type { ReactNode } from 'react';

const CLASS_BY_END = {
  plain: 'justify-center',
  points: 'justify-center bg-butter',
  words: 'justify-end',
} as const;

interface ListRowProps {
  readonly leading?: ReactNode;
  readonly title: ReactNode;
  readonly detail?: ReactNode;
  readonly end?: ReactNode;
  readonly endVariant?: keyof typeof CLASS_BY_END;
  readonly onOpen?: () => void;
  readonly isCurrent?: boolean;
}

const ROW_CLASS = 'flex min-h-(--row-height) w-full items-center gap-3 pl-5 text-left';

// @FollowsBlueprint atom-plain
export function ListRow({
  leading,
  title,
  detail,
  end,
  endVariant = 'plain',
  onOpen,
  isCurrent = false,
}: ListRowProps) {
  const content = (
    <>
      {leading}
      <span
        className={clsx(
          'flex min-w-0 flex-1 flex-col gap-0.5 py-2',
          end === undefined ? 'pr-5' : null,
        )}
      >
        <span className="text-[1.0625rem] leading-tight font-bold wrap-break-word">{title}</span>
        {detail === undefined ? null : (
          <span className="text-[0.8125rem] leading-tight font-medium text-ink-mute">{detail}</span>
        )}
      </span>
      {end === undefined ? null : (
        <span
          className={clsx(
            'flex min-w-19 items-center self-stretch px-3 font-display text-3xl lg:min-w-21',
            CLASS_BY_END[endVariant],
          )}
        >
          {end}
        </span>
      )}
    </>
  );
  return (
    <li
      className={clsx(
        'border-b border-line',
        isCurrent ? 'bg-butter-deep' : 'bg-(--row-color,var(--color-paper))',
      )}
    >
      {onOpen === undefined ? (
        <div className={ROW_CLASS}>{content}</div>
      ) : (
        <button
          type="button"
          aria-current={isCurrent ? 'true' : undefined}
          onClick={onOpen}
          className={clsx(
            ROW_CLASS,
            'transition-colors focus-visible:-outline-offset-3',
            isCurrent ? null : 'hover:bg-sunk',
          )}
        >
          {content}
        </button>
      )}
    </li>
  );
}
