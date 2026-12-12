import { buildRunnerBibLabel } from '@domain/bib-label.core';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { initialsAvatar } from '../../lib/initials.utils';
import { listPresent } from '../../lib/optional.utils';
import { composeEditionRunnerPath } from '../../routes/route.core';
import { selectStanding } from '../../routes/runner-profile.core';
import { Button } from '../atoms/Button';
import { Show } from '../atoms/Show';
import { formatRank } from '../molecules/leaderboard-chip.utils';
import { FollowStar } from './FollowStar';
import type { RunnerFocus } from './runner-focus.core';
import { StationTimeline } from './StationTimeline';
import { nameTimelineNode } from './station-timeline.core';

const MS_PER_MINUTE = 60_000;

const WHERE_KEY_BY_STANDING = {
  'in-race': 'live.where.in-race',
  'did-not-finish': 'live.where.did-not-finish',
  'did-not-start': 'live.where.did-not-start',
} as const;

const FIGURE_CLASS = 'flex min-w-0 flex-col gap-1 border-l-2 border-ink px-3 first:border-l-0';
const FIGURE_LABEL_CLASS = 'font-mono text-[11px] font-semibold uppercase text-ink-3';
const FIGURE_VALUE_CLASS = 'm-0 truncate font-display text-[18px] font-black tabular-nums';

interface RunnerFocusCardProps {
  readonly editionSlug: string;
  readonly focus: RunnerFocus;
  readonly isFollowing: boolean;
  readonly isFollowPending: boolean;
  readonly onToggleFollow: () => void;
  readonly canPunch: boolean;
  readonly onPunch: () => void;
  readonly isRaceOver: boolean;
}

// @FollowsBlueprint organism-presentational
export function RunnerFocusCard({
  editionSlug,
  focus,
  isFollowing,
  isFollowPending,
  onToggleFollow,
  canPunch,
  onPunch,
  isRaceOver,
}: RunnerFocusCardProps) {
  const { t } = useTranslation();
  const { runner } = focus.entry;
  const standing = selectStanding(focus.entry.status, isRaceOver);
  const emptyValue = t('common.empty-value');
  return (
    <section className="flex flex-col gap-3 border-2 border-ink bg-card p-3">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-forest font-display text-[16px] font-black uppercase text-paper">
          {initialsAvatar(runner.displayName).initials}
        </span>
        <a
          href={composeEditionRunnerPath(editionSlug, runner.slug)}
          aria-label={t('live.focus.sheet', { name: runner.displayName })}
          className="flex min-w-0 flex-1 flex-col text-ink"
        >
          <strong className="truncate font-display text-[18px] font-black uppercase">
            {runner.displayName}
          </strong>
          <span className="truncate font-mono text-[12px] text-ink-3">
            {listPresent(runner.bib).map(
              (bib) => `${t('live.focus.bib', { bib: buildRunnerBibLabel(bib) })} · `,
            )}
            {t('live.focus.rank', { rank: formatRank(focus.entry.rank, t('common.ex-aequo')) })}
            {' · '}
            {t(WHERE_KEY_BY_STANDING[standing.kind], { loop: standing.loopIndex })}
          </span>
        </a>
        <FollowStar
          runnerName={runner.displayName}
          isFollowing={isFollowing}
          isPending={isFollowPending}
          onToggle={onToggleFollow}
        />
      </div>
      <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
      <dl className="m-0 grid grid-cols-3 border-t-2 border-ink pt-3">
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.next')}</dt>
          <dd className={FIGURE_VALUE_CLASS}>
            {listPresent(focus.nextNode).map((node) => nameTimelineNode(node, t))}
            <Show when={focus.nextNode === null}>{emptyValue}</Show>
          </dd>
        </div>
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.arrival')}</dt>
          <dd className={FIGURE_VALUE_CLASS}>
            {listPresent(focus.arrival).map((arrival) =>
              formatHourMinute(new Date(arrival.arrivalMs)),
            )}
            <Show when={focus.arrival === null}>{emptyValue}</Show>
          </dd>
        </div>
        <div className={FIGURE_CLASS}>
          <dt className={FIGURE_LABEL_CLASS}>{t('live.focus.margin')}</dt>
          <dd className={FIGURE_VALUE_CLASS}>
            {listPresent(focus.arrival).map((arrival) =>
              t('live.focus.margin-value', {
                minutes: Math.round(arrival.marginMs / MS_PER_MINUTE),
              }),
            )}
            <Show when={focus.arrival === null}>{emptyValue}</Show>
          </dd>
        </div>
      </dl>
      <Show when={canPunch}>
        <Button variant="primary" onClick={onPunch}>
          {t('live.focus.punch')}
        </Button>
      </Show>
    </section>
  );
}
