import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatCoveredKilometres } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import type { RankedRelayTeamDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectStanding } from '../../routes/runner-profile.core';
import { ProgressBar } from '../atoms/ProgressBar';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { StandingMark } from '../molecules/StandingMark';
import type { FollowControls } from './follow-controls.types';
import { FollowStar } from './FollowStar';
import { filterRunnerList } from './runner-list.core';

const NOBODY: ReadonlySet<string> = new Set();

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'short:text-[14px]',
  long: 'text-[12px] short:font-display short:text-[11px]',
};

const ROW_CLASS_BY_TONE = { followed: 'bg-sky', 'not-followed': '' } as const;
const AVATAR_CLASS_BY_TONE = { followed: 'bg-rust', 'not-followed': 'bg-forest' } as const;

interface RelayRankingProps {
  readonly editionSlug: string;
  readonly relayRanked: readonly RankedRelayTeamDto[];
  readonly progressBySlug: ReadonlyMap<string, number>;
  readonly loopDistanceMetres: number;
  readonly search: string;
  readonly follow: FollowControls | null;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function RelayRanking({
  editionSlug,
  relayRanked,
  progressBySlug,
  loopDistanceMetres,
  search,
  follow,
  isRaceOver,
}: RelayRankingProps) {
  const { t, i18n } = useTranslation();
  const followedSlugs = follow?.followedSlugs ?? NOBODY;
  const searched = [
    ...filterRunnerList(relayRanked, { filter: 'all', search, followedSlugs: NOBODY }),
    ...filterRunnerList(relayRanked, { filter: 'out', search, followedSlugs: NOBODY }),
  ];
  return (
    <>
      <Show when={searched.length === 0}>
        <p className="m-0 text-ink-3">{t('live.relay.empty')}</p>
      </Show>
      <Show when={searched.length > 0}>
        <ol
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The relay teams are the one list of this tab.
          className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-card p-0"
        >
          {searched.map((team) => {
            const standing = selectStanding(team.status, isRaceOver);
            const isFollowing = followedSlugs.has(team.runner.slug);
            const tone = isFollowing ? 'followed' : 'not-followed';
            const progress = progressBySlug.get(team.runner.slug);
            return (
              <li
                key={team.runner.slug}
                className={clsx(
                  'flex items-center gap-2 border-b border-line pl-3 last:border-b-0 short:gap-1',
                  follow === null && 'pr-3',
                  ROW_CLASS_BY_TONE[tone],
                )}
              >
                <a
                  href={composeEditionRunnerPath(editionSlug, team.runner.slug)}
                  className="flex min-h-14 short:min-h-15 min-w-0 flex-1 items-center gap-3 py-2 short:gap-1.5 short:py-0.5 text-ink"
                >
                  <span className="w-min min-w-7 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                    {formatRank(team.rank, t('common.ex-aequo'))}
                  </span>
                  <span
                    className={clsx(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[14px] font-black uppercase text-paper',
                      AVATAR_CLASS_BY_TONE[tone],
                    )}
                  >
                    {initialsAvatar(team.runner.displayName).initials}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 short:gap-0.5">
                    <span
                      className={clsx(
                        'break-words font-semibold leading-tight',
                        NAME_CLASS_BY_SIZE[selectNameSize(team.runner.displayName)],
                      )}
                    >
                      {team.runner.displayName}
                      {listPresent(team.currentRunnerName).map((name) => (
                        <span key="current">{t('live.relay.current-runner', { name })}</span>
                      ))}
                    </span>
                    {listPresent(progress).map((fraction) => (
                      <ProgressBar key="progress" fraction={fraction} tone={tone} />
                    ))}
                    <Show when={team.currentRunnerName === null}>
                      <span className="font-mono text-[11px] uppercase text-ink-3">
                        {t('live.relay.no-current')}
                      </span>
                    </Show>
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
                    runnerSlug={team.runner.slug}
                    key="follow"
                    runnerName={team.runner.displayName}
                    isFollowing={isFollowing}
                    sends={controls.sends}
                    onToggle={() => {
                      controls.onToggle(team.runner, isFollowing);
                    }}
                  />
                ))}
              </li>
            );
          })}
        </ol>
      </Show>
    </>
  );
}
