import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { initialsAvatar } from '../../lib/initials.utils';
import type { RankedRelayTeamDto, RankedRunnerDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectRunnerStanding } from '../../routes/runner-profile.core';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { FollowStar } from './FollowStar';
import { RelayRanking } from './RelayRanking';
import {
  countRunnerList,
  filterRunnerList,
  type RaceKind,
  type RunnerListFilter,
  selectRaceKind,
} from './runner-list.core';

const LIST_FILTERS: readonly RunnerListFilter[] = ['all', 'followed', 'out'];
const RACE_KINDS: readonly RaceKind[] = ['solo', 'relay'];

const WHERE_KEY_BY_STANDING = {
  'in-race': 'live.where.in-race',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

const FILTER_LABEL_KEY = {
  all: 'live.filter.all',
  followed: 'live.filter.followed',
  out: 'live.filter.out',
} as const;

const RACE_KIND_LABEL_KEY = { solo: 'live.race.solo', relay: 'live.race.relay' } as const;

interface RunnerListProps {
  readonly editionSlug: string;
  readonly ranked: readonly RankedRunnerDto[];
  readonly relayRanked: readonly RankedRelayTeamDto[];
  readonly followedSlugs: ReadonlySet<string>;
  readonly isFollowPending: boolean;
  readonly onToggleFollow: (runnerSlug: string, isFollowing: boolean) => void;
}

// @FollowsBlueprint organism-presentational
export function RunnerList({
  editionSlug,
  ranked,
  relayRanked,
  followedSlugs,
  isFollowPending,
  onToggleFollow,
}: RunnerListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RunnerListFilter>('all');
  const [requestedKind, setRequestedKind] = useState<RaceKind>('solo');
  const raceKind = selectRaceKind(requestedKind, relayRanked.length);
  const counts = countRunnerList(ranked);
  const filterCounts: Readonly<Record<RunnerListFilter, number>> = {
    all: counts.inRace,
    followed: followedSlugs.size,
    out: counts.out,
  };
  const shown = filterRunnerList(ranked, { filter, search, followedSlugs });

  return (
    <section className="flex flex-col gap-3">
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
      <Show when={relayRanked.length > 0}>
        <SegmentedChoice
          label={t('live.race-kind')}
          options={RACE_KINDS.map((kind) => ({ value: kind, label: t(RACE_KIND_LABEL_KEY[kind]) }))}
          selected={raceKind}
          onSelect={setRequestedKind}
        />
      </Show>
      <Show when={raceKind === 'relay'}>
        <RelayRanking editionSlug={editionSlug} relayRanked={relayRanked} search={search} />
      </Show>
      <Show when={raceKind === 'solo'}>
        <SegmentedChoice
          label={t('live.list-filter')}
          options={LIST_FILTERS.map((option) => ({
            value: option,
            label: t(FILTER_LABEL_KEY[option], { count: filterCounts[option] }),
          }))}
          selected={filter}
          onSelect={setFilter}
        />
        <Show when={shown.length === 0}>
          <p className="m-0 text-ink-3">{t('live.list-empty')}</p>
        </Show>
        <ul className="m-0 flex list-none flex-col border-2 border-ink bg-card p-0">
          {shown.map((entry) => {
            const standing = selectRunnerStanding(entry.status);
            const isFollowing = followedSlugs.has(entry.runner.slug);
            return (
              <li
                key={entry.runner.slug}
                className="flex min-h-14 items-center gap-2 border-b border-line pl-3 last:border-b-0"
              >
                <a
                  href={composeEditionRunnerPath(editionSlug, entry.runner.slug)}
                  className="flex min-w-0 flex-1 items-center gap-3 py-2 text-ink"
                >
                  <span className="w-7 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                    {formatRank(entry.rank, t('common.ex-aequo'))}
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-forest font-display text-[14px] font-black uppercase text-paper">
                    {initialsAvatar(entry.runner.displayName).initials}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    {entry.runner.displayName}
                  </span>
                  <span className="shrink-0 font-mono text-[12px] uppercase text-ink-3">
                    {t(WHERE_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex })}
                  </span>
                </a>
                <FollowStar
                  runnerName={entry.runner.displayName}
                  isFollowing={isFollowing}
                  isPending={isFollowPending}
                  onToggle={() => {
                    onToggleFollow(entry.runner.slug, isFollowing);
                  }}
                />
              </li>
            );
          })}
        </ul>
      </Show>
    </section>
  );
}
