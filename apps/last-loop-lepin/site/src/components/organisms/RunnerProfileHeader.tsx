import { buildRunnerBibLabel } from '@domain/bib-label.core';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import { Show } from '../atoms/Show';
import { FollowStar } from './FollowStar';

interface RunnerProfileHeaderProps {
  readonly displayName: string;
  readonly editionName: string | null;
  readonly bib: number | null;
  readonly rank: string;
  readonly isFollowable: boolean;
  readonly isFollowing: boolean;
  readonly isFollowPending: boolean;
  readonly onToggleFollow: () => void;
}

// @FollowsBlueprint organism-presentational
export function RunnerProfileHeader({
  displayName,
  editionName,
  bib,
  rank,
  isFollowable,
  isFollowing,
  isFollowPending,
  onToggleFollow,
}: RunnerProfileHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex items-start gap-3 border-2 border-ink bg-forest p-4 text-paper">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-paper/70">
          {t('runner-profile.eyebrow')}
          {listPresent(editionName).map((shown) => ` · ${shown}`)}
        </span>
        <h1 className="m-0 break-words font-display text-[32px] font-black uppercase leading-none">
          {displayName}
        </h1>
        <span className="font-mono text-[12px] uppercase">
          {listPresent(bib).map((shownBib) =>
            t('runner-profile.header', { bib: buildRunnerBibLabel(shownBib), rank }),
          )}
          <Show when={bib === null}>{t('runner-profile.header-no-bib', { rank })}</Show>
        </span>
      </div>
      <Show when={isFollowable}>
        <FollowStar
          runnerName={displayName}
          isFollowing={isFollowing}
          isPending={isFollowPending}
          onToggle={onToggleFollow}
        />
      </Show>
    </header>
  );
}
