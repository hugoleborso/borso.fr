import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { apiUrl } from '../../lib/api';
import { formatRaceDate } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import { useArchivedEditionPodium } from '../../lib/queries/standings';
import type { RaceEditionDto } from '../../lib/race.types';
import { composeArchivedRacePath } from '../../routes/archived-race.core';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { isOutStanding, selectFinalStanding } from '../../routes/runner-profile.core';
import { ButtonLink } from '../atoms/ButtonLink';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { RetryNote } from '../molecules/RetryNote';
import { StandingMark } from '../molecules/StandingMark';
import { isFirstReadFailed } from './first-read-failure.core';

const STANDING_ICON_SIZE_PX = 44;

interface ArchivedEditionCardProps {
  readonly edition: RaceEditionDto;
  readonly locale: string;
}

// @FollowsBlueprint organism-query-owning
export function ArchivedEditionCard({ edition, locale }: ArchivedEditionCardProps) {
  const { t } = useTranslation();
  const archive = useArchivedEditionPodium(edition.slug);
  const summary = archive.data;
  const podium = summary?.podium ?? [];
  const startsAt = new Date(edition.startsAt);

  return (
    <article className="flex flex-col gap-3 snug:gap-0 snug:-space-y-0.5">
      <div className="flex flex-col border-2 border-ink bg-card text-ink">
        <div className="flex">
          <header className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3.5 snug:flex-row snug:flex-wrap snug:items-baseline snug:gap-x-2 snug:gap-y-0 snug:py-1 snug:leading-tight">
            <h2 className="m-0 font-display type-64 snug:type-32 font-black leading-[0.92]">
              {startsAt.getFullYear()}
            </h2>
            <span className="font-serif text-[17px] italic">
              {formatRaceDate(startsAt, locale)}
            </span>
            <span className="min-w-0 max-w-full break-words font-mono text-[12px] uppercase">
              {edition.displayName}
              {listPresent(summary).map(
                ({ loopCount, starterCount }) =>
                  ` · ${t('archives.loops-and-starters', { loops: loopCount, starters: starterCount })}`,
              )}
            </span>
          </header>
          <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-0.5 snug:flex-row snug:flex-wrap snug:content-center snug:gap-x-1.5 snug:gap-y-0 border-l-2 border-dashed border-ink bg-sky">
            <span className="text-rust snug:*:size-7">
              <Icon name="course" size={STANDING_ICON_SIZE_PX} />
            </span>
            <span className="font-display type-34 snug:type-28 font-black leading-none tabular-nums">
              {summary?.standingCount ?? t('common.empty-value')}
            </span>
            <span className="font-mono text-[11px] uppercase snug:w-full snug:text-center snug:leading-tight">
              {t('archives.standing')}
            </span>
          </div>
        </div>
        <Show when={isFirstReadFailed(archive)}>
          <div className="border-t-2 border-dashed border-ink px-4 py-3 snug:py-1">
            <RetryNote
              sentence={t('archives.standings-unavailable')}
              isReadingAgain={archive.isFetching}
              onReadAgain={() => {
                void archive.refetch();
              }}
            />
          </div>
        </Show>
        <ol
          aria-label={t('archives.podium-label', { edition: edition.displayName })}
          className="m-0 flex list-none flex-col border-t-2 border-dashed border-ink p-0"
        >
          {podium.map((entry) => {
            const standing = selectFinalStanding(entry.status);
            return (
              <li key={entry.runner.slug} className="border-b border-line last:border-b-0">
                <a
                  href={composeEditionRunnerPath(edition.slug, entry.runner.slug)}
                  className="flex min-h-11 items-center gap-3 px-4 py-1 font-mono text-[13px] text-ink"
                >
                  <span className="w-min min-w-7 shrink-0 font-semibold tabular-nums">
                    {formatRank(entry.rank, t('common.ex-aequo'))}
                  </span>
                  <span className="min-w-0 flex-1 break-words font-semibold leading-tight">
                    {entry.runner.displayName}
                  </span>
                  <span
                    className={clsx(
                      'shrink-0 uppercase',
                      isOutStanding(standing) ? 'text-rust' : 'text-ink',
                    )}
                  >
                    <StandingMark standing={standing} />
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>
      <ButtonLink href={composeArchivedRacePath(edition.slug)} variant="primary">
        {`▶ ${t('archives.replay')}`}
      </ButtonLink>
      <div className="grid grid-cols-2 gap-3 snug:gap-0 snug:-space-x-0.5 snug:*:leading-none">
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
