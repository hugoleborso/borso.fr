import { buildRunnerBibLabel } from '@domain/bib-label.core';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import { Show } from '../atoms/Show';
import type { AdminErrorMessage } from './admin-errors.core';
import type { FollowStars } from './follow-stars.hook';
import { FollowStar } from './FollowStar';
import { RefusalText } from './RefusalText';

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'type-22',
  long: 'text-[13px] sm:type-22',
};

const EDITION_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'tracking-[0.12em]',
  long: 'leading-tight',
};

interface RunnerProfileHeaderProps {
  readonly displayName: string;
  readonly editionName: string | null;
  readonly bib: number | null;
  readonly rank: string;
  readonly validatedCount: number | null;
  readonly badge: ReactNode;
  readonly isFollowable: boolean;
  readonly isFollowing: boolean;
  readonly runnerSlug: string;
  readonly followSends: FollowStars['sends'];
  readonly followRefusal: AdminErrorMessage | null;
  readonly onToggleFollow: () => void;
}

// @FollowsBlueprint organism-presentational
export function RunnerProfileHeader({
  displayName,
  editionName,
  bib,
  rank,
  validatedCount,
  badge,
  isFollowable,
  isFollowing,
  runnerSlug,
  followSends,
  followRefusal,
  onToggleFollow,
}: RunnerProfileHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex shrink-0 flex-col gap-1 short:gap-0.5 border-2 border-ink bg-forest px-4 py-3 short:py-1.5 text-paper">
      {listPresent(editionName).map((shown) => (
        <span
          key="edition"
          className={clsx(
            'font-mono text-[11px] font-semibold uppercase text-paper/70',
            EDITION_CLASS_BY_SIZE[selectNameSize(shown)],
          )}
        >
          {shown}
        </span>
      ))}
      <div className="flex items-center gap-2">
        <h1
          className={clsx(
            'm-0 min-w-0 flex-1 break-words font-display font-black uppercase leading-tight',
            NAME_CLASS_BY_SIZE[selectNameSize(displayName)],
          )}
        >
          {displayName}
        </h1>
        {badge}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 font-mono text-[12px] leading-tight uppercase">
          <div className="-mt-1 w-fit bg-paper px-1 normal-case empty:hidden short:mt-0">
            <RefusalText failure={followRefusal} isNamedAround />
          </div>
          {listPresent(bib).map((shownBib) =>
            t('runner-profile.header', { bib: buildRunnerBibLabel(shownBib), rank }),
          )}
          <Show when={bib === null}>{t('runner-profile.header-no-bib', { rank })}</Show>
          {listPresent(validatedCount).map(
            (count) => ` · ${t('runner-profile.validated-count', { count })}`,
          )}
        </div>
        <Show when={isFollowable}>
          <span className="flex shrink-0 bg-paper">
            <FollowStar
              runnerName={displayName}
              isFollowing={isFollowing}
              runnerSlug={runnerSlug}
              sends={followSends}
              onToggle={onToggleFollow}
            />
          </span>
        </Show>
      </div>
    </header>
  );
}
