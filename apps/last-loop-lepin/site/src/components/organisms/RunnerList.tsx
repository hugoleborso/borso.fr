import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCoveredKilometres } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RankedRelayTeamDto, RankedRunnerDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectStanding } from '../../routes/runner-profile.core';
import { Icon } from '../atoms/Icon';
import { ProgressBar } from '../atoms/ProgressBar';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { StandingMark } from '../molecules/StandingMark';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import type { FollowControls } from './follow-controls.types';
import { FollowStar } from './FollowStar';
import { RelayRanking } from './RelayRanking';
import {
  countRunnerList,
  filterRunnerList,
  listRunnerListFilters,
  type RaceKind,
  type RunnerListFilter,
  selectRaceKind,
} from './runner-list.core';

const NOBODY: ReadonlySet<string> = new Set();
const RACE_KINDS: readonly RaceKind[] = ['solo', 'relay'];

const FILTER_LABEL_KEY = {
  all: 'live.filter.all',
  followed: 'live.filter.followed',
  out: 'live.filter.out',
} as const;

const ROW_CLASS_BY_TONE = { followed: 'bg-sky', 'not-followed': '' } as const;
const AVATAR_CLASS_BY_TONE = { followed: 'bg-rust', 'not-followed': 'bg-forest' } as const;

const RACE_KIND_LABEL_KEY = { solo: 'live.race.solo', relay: 'live.race.relay' } as const;

interface RunnerListProps {
  readonly editionSlug: string;
  readonly ranked: readonly RankedRunnerDto[];
  readonly relayRanked: readonly RankedRelayTeamDto[];
  readonly progressBySlug: ReadonlyMap<string, number>;
  readonly loopDistanceMetres: number;
  readonly follow: FollowControls | null;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function RunnerList({
  editionSlug,
  ranked,
  relayRanked,
  progressBySlug,
  loopDistanceMetres,
  follow,
  isRaceOver,
}: RunnerListProps) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RunnerListFilter>('all');
  const [requestedKind, setRequestedKind] = useState<RaceKind>('solo');
  const raceKind = selectRaceKind(requestedKind, relayRanked.length);
  const followedSlugs = follow?.followedSlugs ?? NOBODY;
  const counts = countRunnerList(ranked);
  const filterCounts: Readonly<Record<RunnerListFilter, number>> = {
    all: counts.inRace,
    followed: followedSlugs.size,
    out: counts.out,
  };
  const shown = filterRunnerList(ranked, { filter, search, followedSlugs });

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3 short:gap-0.5">
      <label className="flex min-h-12 items-center gap-2 border-2 border-ink bg-card px-3">
        <Icon name="search" />
        <input
          type="search"
          value={search}
          placeholder={t('live.search')}
          aria-label={t('live.search-label')}
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] outline-none"
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
      </label>
      <div className="flex shrink-0 flex-wrap gap-2 *:flex-auto">
        <Show when={relayRanked.length > 0}>
          <SegmentedChoice
            label={t('live.race-kind')}
            options={RACE_KINDS.map((kind) => ({
              value: kind,
              label: t(RACE_KIND_LABEL_KEY[kind]),
            }))}
            selected={raceKind}
            onSelect={setRequestedKind}
          />
        </Show>
        <Show when={raceKind === 'solo'}>
          <SegmentedChoice
            label={t('live.list-filter')}
            options={listRunnerListFilters(follow !== null).map((option) => ({
              value: option,
              label: t(FILTER_LABEL_KEY[option], { count: filterCounts[option] }),
            }))}
            selected={filter}
            onSelect={setFilter}
          />
        </Show>
      </div>
      <Show when={raceKind === 'relay'}>
        <RelayRanking
          isRaceOver={isRaceOver}
          editionSlug={editionSlug}
          relayRanked={relayRanked}
          progressBySlug={progressBySlug}
          loopDistanceMetres={loopDistanceMetres}
          search={search}
          follow={follow}
        />
      </Show>
      <Show when={raceKind === 'solo'}>
        <Show when={shown.length === 0}>
          <p className="m-0 text-ink-3">{t('live.list-empty')}</p>
        </Show>
        <Show when={shown.length > 0}>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners are the one list of this tab.
            className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-card p-0"
          >
            {shown.map((entry) => {
              const standing = selectStanding(entry.status, isRaceOver);
              const isFollowing = followedSlugs.has(entry.runner.slug);
              const tone = isFollowing ? 'followed' : 'not-followed';
              const progress = progressBySlug.get(entry.runner.slug);
              return (
                <li
                  key={entry.runner.slug}
                  className={clsx(
                    'flex min-h-14 items-center gap-2 border-b border-line pl-3 last:border-b-0 short:min-h-15 short:gap-1',
                    follow === null && 'pr-3',
                    ROW_CLASS_BY_TONE[tone],
                  )}
                >
                  <a
                    href={composeEditionRunnerPath(editionSlug, entry.runner.slug)}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2 short:gap-1.5 short:self-stretch short:py-0.5 text-ink"
                  >
                    <span className="w-min min-w-7 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                      {formatRank(entry.rank, t('common.ex-aequo'))}
                    </span>
                    <span
                      className={clsx(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[14px] font-black uppercase text-paper',
                        AVATAR_CLASS_BY_TONE[tone],
                      )}
                    >
                      {initialsAvatar(entry.runner.displayName).initials}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1 short:gap-0.5">
                      <span className="break-words font-semibold leading-tight short:text-[14px]">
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
                      <span className="shrink-0 font-mono text-[12px] uppercase text-ink-3">
                        <StandingMark standing={standing} />
                      </span>
                    </Show>
                  </a>
                  {listPresent(follow).map((controls) => (
                    <FollowStar
                      runnerSlug={entry.runner.slug}
                      key="follow"
                      runnerName={entry.runner.displayName}
                      isFollowing={isFollowing}
                      sends={controls.sends}
                      onToggle={() => {
                        controls.onToggle(entry.runner, isFollowing);
                      }}
                    />
                  ))}
                </li>
              );
            })}
          </ul>
        </Show>
      </Show>
    </section>
  );
}
