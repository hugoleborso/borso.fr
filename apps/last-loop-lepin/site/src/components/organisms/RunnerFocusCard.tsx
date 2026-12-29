import { buildRunnerBibLabel } from '@domain/bib-label.core';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { WhenRead } from '../molecules/WhenRead';
import type { FollowControls } from './follow-controls.types';
import { FollowStar } from './FollowStar';
import { type RunnerFocus, selectFocusRankLabel, selectFocusWhereLabel } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';

const MS_PER_MINUTE = 60_000;

const FIGURE_CLASS =
  'flex min-w-0 items-baseline gap-2 border-l-2 border-ink px-3 first:border-l-0';
const FIGURE_LABEL_CLASS = 'font-mono text-[11px] font-semibold uppercase text-ink-3';
const FIGURE_VALUE_CLASS = 'm-0 font-display text-[18px] leading-tight font-black tabular-nums';
const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[18px] leading-tight',
  long: 'text-[13px] leading-tight lg:text-[18px]',
};

interface RunnerFocusCardProps {
  readonly editionSlug: string;
  readonly focus: RunnerFocus;
  readonly loopDistanceMetres: number;
  readonly loopFraction: number | null;
  readonly follow: FollowControls | null;
  readonly isRaceOver: boolean;
  readonly isPositionRead: boolean;
}

// @FollowsBlueprint organism-presentational
export function RunnerFocusCard({
  editionSlug,
  focus,
  loopDistanceMetres,
  loopFraction,
  follow,
  isRaceOver,
  isPositionRead,
}: RunnerFocusCardProps) {
  const { t, i18n } = useTranslation();
  const { runner } = focus.entry;
  const rankLabel = selectFocusRankLabel(focus.entry.rank);
  const whereLabel = selectFocusWhereLabel({
    status: focus.entry.status,
    isRaceOver,
    loopDistanceMetres,
    loopFraction,
    language: i18n.language,
  });
  return (
    <section className="flex flex-col gap-1.5 px-3 py-1.5 short:gap-1 short:py-1">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-forest font-display text-[16px] font-black uppercase text-paper">
          {initialsAvatar(runner.displayName).initials}
        </span>
        <a
          href={composeEditionRunnerPath(editionSlug, runner.slug)}
          aria-label={t('live.focus.sheet', { name: runner.displayName })}
          className="flex min-h-11 min-w-0 flex-1 flex-col text-ink"
        >
          <strong
            className={clsx(
              'break-words font-display font-black uppercase',
              NAME_CLASS_BY_SIZE[selectNameSize(runner.displayName)],
            )}
          >
            {runner.displayName}
          </strong>
          <span className="font-mono text-[12px] leading-tight text-ink-3">
            {listPresent(runner.bib).map(
              (bib) => `${t('live.focus.bib', { bib: buildRunnerBibLabel(bib) })} · `,
            )}
            {t(rankLabel.key, rankLabel)}
            {' · '}
            {t(whereLabel.key, whereLabel)}
          </span>
        </a>
        {listPresent(follow).map((controls) => (
          <FollowStar
            key="follow"
            runnerName={runner.displayName}
            isFollowing={controls.followedSlugs.has(runner.slug)}
            isPending={controls.runnersBeingSaved.has(runner.slug)}
            onToggle={() => {
              controls.onToggle(runner.slug, controls.followedSlugs.has(runner.slug));
            }}
          />
        ))}
      </div>
      <WhenRead isRead={isPositionRead}>
        <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
      </WhenRead>
      {listPresent(focus.arrival)
        .filter(() => !isRaceOver)
        .map((arrival) => (
          <dl
            key="arrival"
            className="m-0 grid grid-cols-[auto_minmax(0,1fr)] border-t-2 border-ink pt-1.5 short:pt-0.5"
          >
            <div className={FIGURE_CLASS}>
              <dt className={FIGURE_LABEL_CLASS}>
                <span aria-hidden="true">{t('live.focus.arrival')}</span>
                <span className="sr-only">
                  {t('live.focus.arrival-spoken', { loop: focus.loopIndex })}
                </span>
              </dt>
              <dd className={FIGURE_VALUE_CLASS}>
                {formatHourMinute(new Date(arrival.arrivalMs))}
              </dd>
            </div>
            <div className={FIGURE_CLASS}>
              <dt className={FIGURE_LABEL_CLASS}>
                <span aria-hidden="true">{t('live.focus.margin')}</span>
                <span className="sr-only">
                  {t('live.focus.margin-spoken', { loop: focus.loopIndex })}
                </span>
              </dt>
              <dd className={FIGURE_VALUE_CLASS}>
                {t('live.focus.margin-value', {
                  minutes: Math.round(arrival.marginMs / MS_PER_MINUTE),
                })}
              </dd>
            </div>
          </dl>
        ))}
    </section>
  );
}
