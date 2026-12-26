import type { JSX, ReactNode } from 'react';

export interface PageTitleProps {
  readonly children: ReactNode;
  readonly overline?: ReactNode;
  readonly subtitle?: ReactNode;
  readonly trailing?: ReactNode;
  readonly hasMark?: boolean;
}

const MARK_SOURCE = '/icons/coin-face.webp';
const MARK_SIZE_PX = 28;

// @FollowsBlueprint atom-plain
export function PageTitle({
  children,
  overline,
  subtitle,
  trailing,
  hasMark = false,
}: PageTitleProps): JSX.Element {
  return (
    <header className="pt-4 pb-5 short:pt-1.5 short:pb-1">
      {overline === undefined ? null : (
        <p className="m-0 mb-0.5 text-caption text-ink-muted">{overline}</p>
      )}
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 min-w-0 m-0 font-display text-display short:text-focus text-ink">
          {hasMark ? (
            <img
              src={MARK_SOURCE}
              alt=""
              width={MARK_SIZE_PX}
              height={MARK_SIZE_PX}
              data-opening-dock=""
              className="size-7 shrink-0"
            />
          ) : null}
          <span className="min-w-0">{children}</span>
        </h1>
        {trailing === undefined ? null : (
          <div data-title-trailing="" className="shrink-0 -my-1.5">
            {trailing}
          </div>
        )}
      </div>
      {subtitle === undefined ? null : (
        <p className="m-0 mt-1 short:mt-0 text-caption text-ink-muted first-letter:uppercase">
          {subtitle}
        </p>
      )}
    </header>
  );
}
