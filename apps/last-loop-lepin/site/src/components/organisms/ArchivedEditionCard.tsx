import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { apiUrl } from '../../lib/api';
import { formatRaceDate } from '../../lib/formatters.utils';
import { useArchivedEditionPodium } from '../../lib/queries/standings';
import type { RaceEditionDto } from '../../lib/race.types';
import { composeArchivedRacePath } from '../../routes/archived-race.core';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { isOutStanding, selectFinalStanding } from '../../routes/runner-profile.core';
import { ButtonLink } from '../atoms/ButtonLink';
import { Icon } from '../atoms/Icon';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';

const STANDING_ICON_SIZE_PX = 44;

const WHERE_KEY_BY_STANDING = {
  'in-race': 'common.loop-short',
  finisher: 'live.where.finisher',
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
    <article className="flex flex-col gap-3">
      <div className="flex flex-col border-2 border-ink bg-card text-ink">
        <div className="flex">
          <header className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3.5">
            <h2 className="m-0 font-display text-[64px] font-black leading-[0.92]">
              {startsAt.getFullYear()}
            </h2>
            <span className="font-serif text-[17px] italic">
              {formatRaceDate(startsAt, locale)}
            </span>
            <span className="font-mono text-[12px] uppercase">
              {edition.displayName}
              {' · '}
              {t('archives.loops-and-starters', {
                loops: archive.data?.loopCount ?? 0,
                starters: archive.data?.starterCount ?? 0,
              })}
            </span>
          </header>
          <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-0.5 border-l-2 border-dashed border-ink bg-sky">
            <span className="text-rust">
              <Icon name="course" size={STANDING_ICON_SIZE_PX} />
            </span>
            <span className="font-display text-[34px] font-black leading-none tabular-nums">
              {archive.data?.standingCount ?? 0}
            </span>
            <span className="font-mono text-[10px] uppercase">{t('archives.standing')}</span>
          </div>
        </div>
        <Show when={archive.isError}>
          <p className="m-0 border-t-2 border-dashed border-ink px-4 py-3 text-ink-3">
            {t('archives.standings-unavailable')}
          </p>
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
                  className="flex min-h-11 items-center gap-3 px-4 font-mono text-[13px] text-ink"
                >
                  <span className="w-7 shrink-0 font-semibold tabular-nums">
                    {formatRank(entry.rank, t('common.ex-aequo'))}
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 break-words font-semibold leading-tight">
                    {entry.runner.displayName}
                  </span>
                  <span
                    className={clsx(
                      'shrink-0 uppercase',
                      isOutStanding(standing) ? 'text-rust' : 'text-ink',
                    )}
                  >
                    {t(WHERE_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex })}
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
      <div className="grid grid-cols-2 gap-3">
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
