import { buildBibLabel } from '@domain/bib-label.core';
import { useTranslation } from 'react-i18next';
import { listPresent } from '../../lib/optional.utils';
import type { RankedRelayTeamDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectRunnerStanding } from '../../routes/runner-profile.core';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { filterRunnerList } from './runner-list.core';

const NOBODY: ReadonlySet<string> = new Set();

const WHERE_KEY_BY_STANDING = {
  'in-race': 'live.where.in-race',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

interface RelayRankingProps {
  readonly editionSlug: string;
  readonly relayRanked: readonly RankedRelayTeamDto[];
  readonly search: string;
}

// @FollowsBlueprint organism-presentational
export function RelayRanking({ editionSlug, relayRanked, search }: RelayRankingProps) {
  const { t } = useTranslation();
  const searched = [
    ...filterRunnerList(relayRanked, { filter: 'all', search, followedSlugs: NOBODY }),
    ...filterRunnerList(relayRanked, { filter: 'out', search, followedSlugs: NOBODY }),
  ];
  return (
    <>
      <Show when={searched.length === 0}>
        <p className="m-0 text-ink-3">{t('live.relay.empty')}</p>
      </Show>
      <ol className="m-0 flex list-none flex-col border-2 border-ink bg-card p-0">
        {searched.map((team) => {
          const standing = selectRunnerStanding(team.status);
          return (
            <li key={team.runner.slug} className="border-b border-line last:border-b-0">
              <a
                href={composeEditionRunnerPath(editionSlug, team.runner.slug)}
                className="flex min-h-14 items-center gap-3 px-3 py-2 text-ink"
              >
                <span className="w-7 shrink-0 font-mono text-[12px] tabular-nums text-ink-3">
                  {formatRank(team.rank, t('common.ex-aequo'))}
                </span>
                <span className="flex flex-col min-w-0 flex-1">
                  <span className="truncate font-semibold">
                    {team.runner.displayName}
                    {listPresent(team.runner.bib).map((bib) => (
                      <span key="bib" className="ml-2 font-mono text-[12px] text-ink-3">
                        {buildBibLabel(bib, 'relay')}
                      </span>
                    ))}
                  </span>
                  <span className="truncate font-mono text-[11px] uppercase text-ink-3">
                    {listPresent(team.currentRunnerName).map((name) =>
                      t('live.relay.current', { name }),
                    )}
                    <Show when={team.currentRunnerName === null}>{t('live.relay.no-current')}</Show>
                  </span>
                </span>
                <span className="shrink-0 font-mono text-[12px] uppercase text-ink-3">
                  {t(WHERE_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex })}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </>
  );
}
