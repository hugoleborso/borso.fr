import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { openAsModalDialog } from '@borso/shared/modal-dialog/modal-dialog';
import { formatCoveredKilometres } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import type { useApplyPushBell } from '../../lib/queries/push.queries';
import type { RankedRunnerDto } from '../../lib/race.types';
import { selectStanding } from '../../routes/runner-profile.core';
import { Icon } from '../atoms/Icon';
import { ProgressBar } from '../atoms/ProgressBar';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { StandingMark } from '../molecules/StandingMark';
import type { AdminErrorMessage } from './admin-errors.core';
import type { FollowControls } from './follow-controls.types';
import { FollowAlertSwitch } from './FollowAlertSwitch';
import { FollowStar } from './FollowStar';
import type { LiveAction } from './live-failure.core';
import { RefusalText } from './RefusalText';
import { listFollowedRunners } from './runner-focus.core';
import { filterRunnerList } from './runner-list.core';

const CLOSE_ICON_SIZE_PX = 24;

const DIALOG_CLASS =
  'pinned inset-0 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center border-0 bg-scrim p-0 backdrop:bg-transparent sm:items-center';

const ROW_TONE = { followed: 'bg-sky', 'not-followed': '' } as const;
const AVATAR_TONE = { followed: 'bg-rust', 'not-followed': 'bg-forest' } as const;

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[15px]',
  long: 'text-[13px]',
};

interface FollowSheetProps {
  readonly entries: readonly RankedRunnerDto[];
  readonly progressBySlug: ReadonlyMap<string, number>;
  readonly loopDistanceMetres: number;
  readonly follow: FollowControls;
  readonly followRefusal: AdminErrorMessage | null;
  readonly sheetBell: ReturnType<typeof useApplyPushBell>;
  readonly latestAction: LiveAction;
  readonly onAttempt: (action: LiveAction) => void;
  readonly onPick: (runnerSlug: string) => void;
  readonly onClose: () => void;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function FollowSheet({
  entries,
  progressBySlug,
  loopDistanceMetres,
  follow: { followedSlugs, runnersBeingSaved, onToggle },
  followRefusal,
  sheetBell,
  latestAction,
  onAttempt,
  onPick,
  onClose,
  isRaceOver,
}: FollowSheetProps) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const isFollowLatest = latestAction === 'follow';
  const query = { search, followedSlugs };
  const shown = [
    ...filterRunnerList(entries, { ...query, filter: 'all' }),
    ...filterRunnerList(entries, { ...query, filter: 'out' }),
  ];

  return (
    <dialog
      ref={openAsModalDialog}
      className={DIALOG_CLASS}
      aria-label={t('follow.sheet.dialog-label')}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button
        type="button"
        className="absolute inset-0 border-0 bg-transparent p-0"
        aria-label={t('follow.sheet.dismiss')}
        onClick={onClose}
      />
      <div className="relative z-1 flex max-h-[88dvh] w-full flex-col gap-3.5 border-t-2 border-ink bg-paper px-4 pt-4 pb-6 text-ink sm:max-w-[480px] sm:border-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[12px] font-semibold uppercase tracking-[2px]">
            {t('follow.sheet.title')}
          </span>
          <span className="ml-auto font-mono text-[12px] uppercase">
            {t('follow.sheet.count', {
              count: listFollowedRunners(entries, followedSlugs).length,
            })}
          </span>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center border-0 bg-transparent p-0 text-ink"
            aria-label={t('common.action.close')}
            onClick={onClose}
          >
            <Icon name="close" size={CLOSE_ICON_SIZE_PX} />
          </button>
        </div>
        <label className="flex min-h-12 shrink-0 items-center gap-2.5 border-2 border-ink bg-card px-3">
          <Icon name="search" />
          <input
            type="search"
            value={search}
            placeholder={t('live.search')}
            aria-label={t('live.search-label')}
            className="min-w-0 flex-1 border-0 bg-transparent text-[16px] outline-none"
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </label>
        <Show when={shown.length === 0}>
          <p className="m-0 text-ink-3">{t('live.list-empty')}</p>
        </Show>
        <Show when={shown.length > 0}>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners to follow are the one list of this sheet.
            className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0"
          >
            {shown.map((entry) => {
              const standing = selectStanding(entry.status, isRaceOver);
              const isFollowing = followedSlugs.has(entry.runner.slug);
              const tone = isFollowing ? 'followed' : 'not-followed';
              const progress = progressBySlug.get(entry.runner.slug);
              return (
                <li
                  key={entry.runner.slug}
                  className={clsx('flex items-center border-b border-line', ROW_TONE[tone])}
                >
                  <button
                    type="button"
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-2.5 border-0 bg-transparent px-2 py-1.5 text-left text-ink"
                    aria-label={t('follow.sheet.pick', { name: entry.runner.displayName })}
                    onClick={() => {
                      onPick(entry.runner.slug);
                    }}
                  >
                    <span className="w-min min-w-7 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                      {formatRank(entry.rank, t('common.ex-aequo'))}
                    </span>
                    <span
                      className={clsx(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[15px] font-black uppercase text-paper',
                        AVATAR_TONE[tone],
                      )}
                    >
                      {initialsAvatar(entry.runner.displayName).initials}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span
                        className={clsx(
                          'break-words font-bold leading-tight',
                          NAME_CLASS_BY_SIZE[selectNameSize(entry.runner.displayName)],
                        )}
                      >
                        {entry.runner.displayName}
                      </span>
                      {listPresent(progress).map((fraction) => (
                        <ProgressBar key="progress" fraction={fraction} tone={tone} />
                      ))}
                    </span>
                    {listPresent(progress).map((fraction) => (
                      <span key="distance" className="shrink-0 font-mono text-[12px] tabular-nums">
                        {t('follow.sheet.distance', {
                          kilometres: formatCoveredKilometres(
                            loopDistanceMetres,
                            fraction,
                            i18n.language,
                          ),
                        })}
                      </span>
                    ))}
                    <Show when={progress === undefined}>
                      <span className="shrink-0 font-mono text-[12px] uppercase">
                        <StandingMark standing={standing} />
                      </span>
                    </Show>
                  </button>
                  <FollowStar
                    runnerName={entry.runner.displayName}
                    isFollowing={isFollowing}
                    isPending={runnersBeingSaved.has(entry.runner.slug)}
                    onToggle={() => {
                      onToggle(entry.runner, isFollowing);
                    }}
                  />
                </li>
              );
            })}
          </ul>
        </Show>
        <Show when={isFollowLatest}>
          <RefusalText failure={followRefusal} />
        </Show>
        <FollowAlertSwitch
          applyBell={sheetBell}
          isLatestAction={latestAction === 'sheet-alert'}
          onAttempt={() => {
            onAttempt('sheet-alert');
          }}
        />
      </div>
    </dialog>
  );
}
