import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatLoopDuration } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import { Show } from '../atoms/Show';
import { type FinishedLoop, type LoopTiming, summariseRunnerSplits } from './runner-splits.core';

const PERCENT = 100;

const SPLIT_BAR_CLASS_BY_BEST: Readonly<Record<'best' | 'other', string>> = {
  best: 'bg-rust',
  other: 'bg-forest',
};

interface RunnerSplitsPanelProps {
  readonly timing: LoopTiming;
  readonly finishedLoops: readonly FinishedLoop[];
}

// @FollowsBlueprint organism-presentational
export function RunnerSplitsPanel({ timing, finishedLoops }: RunnerSplitsPanelProps) {
  const { t } = useTranslation();
  const summary = summariseRunnerSplits(timing, finishedLoops);
  return (
    <section
      aria-label={t('runner-profile.splits-label')}
      className="flex min-h-0 flex-col gap-2 border-2 border-ink bg-card px-4 py-3 short:gap-1 short:py-1.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
          {t('runner-profile.splits-label')}
        </h2>
        <span className="font-mono text-[12px] uppercase text-ink-3">
          {listPresent(summary.bestMs).map((bestMs) =>
            t('runner-profile.best', { duration: formatLoopDuration(bestMs) }),
          )}
          {listPresent(summary.averageMs).map(
            (averageMs) =>
              ` · ${t('runner-profile.average', { duration: formatLoopDuration(averageMs) })}`,
          )}
        </span>
      </div>
      <Show when={summary.splits.length === 0}>
        <p className="m-0 text-ink-3">{t('runner-profile.no-loop')}</p>
      </Show>
      <Show when={summary.splits.length > 0}>
        <ol
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The loop times are the one list of the runner page.
          className="m-0 flex min-h-0 list-none flex-col gap-1.5 overflow-y-auto p-0"
        >
          {summary.splits.map((split) => (
            <li
              key={split.loopIndex}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.5rem] items-center gap-2"
            >
              <span className="font-mono text-[12px] text-ink-3">
                {t('common.loop-short', { loop: split.loopIndex })}
              </span>
              <span className="block h-3 bg-line">
                <span
                  className={clsx(
                    'block h-3',
                    SPLIT_BAR_CLASS_BY_BEST[split.isBest ? 'best' : 'other'],
                  )}
                  style={{ width: `${Math.round(split.barFraction * PERCENT)}%` }}
                />
              </span>
              <span className="text-right font-mono text-[12px] tabular-nums">
                {formatLoopDuration(split.durationMs)}
              </span>
            </li>
          ))}
        </ol>
      </Show>
    </section>
  );
}
