import { useTranslation } from 'react-i18next';
import { apiUrl } from '../../lib/api';
import { formatRaceDate } from '../../lib/formatters.utils';
import { useArchivedEditionPodium } from '../../lib/queries/standings';
import type { RaceEditionDto } from '../../lib/race.types';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectFinalStanding } from '../../routes/runner-profile.core';
import { ButtonLink } from '../atoms/ButtonLink';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';

const WHERE_KEY_BY_STANDING = {
  'in-race': 'common.loop-short',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

interface ArchivedEditionCardProps {
  readonly edition: RaceEditionDto;
  readonly locale: string;
}

// @FollowsBlueprint organism-query-owning
export function ArchivedEditionCard({ edition, locale }: ArchivedEditionCardProps) {
  const { t } = useTranslation();
  const archive = useArchivedEditionPodium(edition.slug);
  const podium = archive.data?.podium ?? [];
  const startsAt = new Date(edition.startsAt);

  return (
    <article className="flex flex-col gap-3 border-2 border-ink bg-card p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="m-0 font-display text-[40px] font-black leading-none">
          {startsAt.getFullYear()}
        </h2>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          {formatRaceDate(startsAt, locale)}
        </span>
      </header>
      <p className="m-0 font-mono text-[12px] font-semibold uppercase tracking-[0.08em]">
        {edition.displayName}
        {' · '}
        {t('archives.loops-and-starters', {
          loops: archive.data?.loopCount ?? 0,
          starters: archive.data?.starterCount ?? 0,
        })}
      </p>
      <Show when={archive.isError}>
        <p className="m-0 text-ink-3">{t('archives.standings-unavailable')}</p>
      </Show>
      <ol
        aria-label={t('archives.podium-label', { edition: edition.displayName })}
        className="m-0 flex list-none flex-col border-t-2 border-ink p-0"
      >
        {podium.map((entry) => {
          const standing = selectFinalStanding(entry.status);
          return (
            <li key={entry.runner.slug} className="border-b border-line last:border-b-0">
              <a
                href={composeEditionRunnerPath(edition.slug, entry.runner.slug)}
                className="flex min-h-11 items-center gap-3 py-2 text-ink"
              >
                <span className="w-7 shrink-0 font-display text-[18px] font-black tabular-nums">
                  {formatRank(entry.rank, t('common.ex-aequo'))}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {entry.runner.displayName}
                </span>
                <span className="shrink-0 font-mono text-[12px] uppercase text-ink-3">
                  {t(WHERE_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex })}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <ButtonLink
          size="small"
          href={apiUrl(`/api/standings/${encodeURIComponent(edition.slug)}/csv`)}
        >
          {t('archives.standings-csv')}
        </ButtonLink>
        <ButtonLink
          size="small"
          href={apiUrl(`/api/standings/${encodeURIComponent(edition.slug)}/laps.csv`)}
        >
          {t('archives.laps-csv')}
        </ButtonLink>
      </div>
    </article>
  );
}
