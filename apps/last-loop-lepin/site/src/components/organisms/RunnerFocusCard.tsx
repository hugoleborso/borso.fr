import { buildRunnerBibLabel } from '@domain/bib-label.core';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { Show } from '../atoms/Show';
import { FollowStar } from './FollowStar';
import { type RunnerFocus, selectFocusRankLabel, selectFocusWhereLabel } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';
import { nameTimelineNode } from './station-timeline.core';

const MS_PER_MINUTE = 60_000;

const FIGURE_CLASS = 'flex min-w-0 flex-col gap-0.5 border-l-2 border-ink px-3 first:border-l-0';
const FIGURE_LABEL_CLASS = 'font-mono text-[11px] font-semibold uppercase text-ink-3';
const FIGURE_VALUE_CLASS = 'm-0 break-words font-display leading-tight font-black tabular-nums';
const FIGURE_SIZE_CLASS: Readonly<Record<NameSize, string>> = {
  regular: 'text-[18px]',
  long: 'text-[12px] lg:text-[18px]',
};
const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'text-[18px]',
  long: 'text-[13px] lg:text-[18px]',
};

interface FocusFollowControls {
  readonly isFollowing: boolean;
  readonly isPending: boolean;
  readonly onToggle: () => void;
}

interface RunnerFocusCardProps {
  readonly editionSlug: string;
  readonly focus: RunnerFocus;
  readonly loopDistanceMetres: number;
  readonly loopFraction: number | null;
  readonly follow: FocusFollowControls | null;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function RunnerFocusCard({
  editionSlug,
  focus,
  loopDistanceMetres,
  loopFraction,
  follow,
  isRaceOver,
}: RunnerFocusCardProps) {
  const { t, i18n } = useTranslation();
  const { runner } = focus.entry;
  const emptyValue = t('common.empty-value');
  const rankLabel = selectFocusRankLabel(focus.entry.rank);
  const whereLabel = selectFocusWhereLabel({
    status: focus.entry.status,
    isRaceOver,
    loopDistanceMetres,
    loopFraction,
    language: i18n.language,
  });
  const nextName = listPresent(focus.nextNode)
    .map((node) => nameTimelineNode(node, t))
    .join('');
  return (
    <section className="flex flex-col gap-2 px-3 py-2">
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
              'break-words font-display font-black uppercase leading-tight',
              NAME_CLASS_BY_SIZE[selectNameSize(runner.displayName)],
            )}
          >
            {runner.displayName}
          </strong>
          <span className="font-mono text-[12px] text-ink-3">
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
            isFollowing={controls.isFollowing}
            isPending={controls.isPending}
            onToggle={controls.onToggle}
          />
        ))}
      </div>
      <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
      <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto_auto] border-t-2 border-ink pt-2">
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.next')}</dt>
          <dd className={clsx(FIGURE_VALUE_CLASS, FIGURE_SIZE_CLASS[selectNameSize(nextName)])}>
            {nextName}
            <Show when={focus.nextNode === null}>{emptyValue}</Show>
          </dd>
        </div>
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.arrival')}</dt>
          <dd className={clsx(FIGURE_VALUE_CLASS, FIGURE_SIZE_CLASS.regular)}>
            {listPresent(focus.arrival).map((arrival) =>
              formatHourMinute(new Date(arrival.arrivalMs)),
            )}
            <Show when={focus.arrival === null}>{emptyValue}</Show>
          </dd>
        </div>
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.margin')}</dt>
          <dd className={clsx(FIGURE_VALUE_CLASS, FIGURE_SIZE_CLASS.regular)}>
            {listPresent(focus.arrival).map((arrival) =>
              t('live.focus.margin-value', {
                minutes: Math.round(arrival.marginMs / MS_PER_MINUTE),
              }),
            )}
            <Show when={focus.arrival === null}>{emptyValue}</Show>
          </dd>
        </div>
      </dl>
    </section>
  );
}
