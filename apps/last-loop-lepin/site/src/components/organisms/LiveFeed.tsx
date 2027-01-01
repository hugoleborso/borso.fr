import clsx from 'clsx';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { formatHourMinute, formatLoopDuration } from '../../lib/formatters.utils';
import { Show } from '../atoms/Show';
import {
  filterLiveFeed,
  listLiveFeedFilters,
  type LiveFeedEntry,
  type LiveFeedFilter,
  type LiveFeedKind,
} from './live-feed.core';
import { SegmentedChoice } from '../atoms/SegmentedChoice';

const DOT_CLASS_BY_KIND: Readonly<Record<LiveFeedKind, string>> = {
  passage: 'border-forest bg-forest',
  loop: 'border-forest bg-card',
  'best-lap': 'border-rust bg-rust',
  out: 'border-rust bg-card',
  'did-not-start': 'border-rust bg-card',
  'loop-start': 'border-ink bg-ink',
};

const NOBODY: ReadonlySet<string> = new Set();

const FILTER_LABEL_KEY = {
  all: 'live.feed.all',
  followed: 'live.feed.followed',
} as const;

function describeEntry(entry: LiveFeedEntry, translate: TFunction) {
  const duration = formatLoopDuration(entry.durationMs);
  const descriptions: Readonly<Record<LiveFeedKind, readonly [string, string]>> = {
    passage: [entry.runnerName, translate('live.feed.passage', { station: entry.stationName })],
    loop: [entry.runnerName, translate('live.feed.loop', { loop: entry.loopIndex, duration })],
    'best-lap': [
      entry.runnerName,
      translate('live.feed.best-lap', { loop: entry.loopIndex, duration }),
    ],
    out: [entry.runnerName, translate('live.feed.out', { loop: entry.loopIndex })],
    'did-not-start': [entry.runnerName, translate('live.feed.did-not-start')],
    'loop-start': [
      translate('live.feed.loop-start', { loop: entry.loopIndex }),
      translate('live.feed.loop-start-detail'),
    ],
  };
  return descriptions[entry.kind];
}

interface LiveFeedProps {
  readonly entries: readonly LiveFeedEntry[];
  readonly followedSlugs: ReadonlySet<string> | null;
}

// @FollowsBlueprint organism-presentational
export function LiveFeed({ entries, followedSlugs }: LiveFeedProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<LiveFeedFilter>('all');
  const shown = filterLiveFeed(entries, filter, followedSlugs ?? NOBODY);
  const filters = listLiveFeedFilters(followedSlugs !== null);
  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3 short:gap-1.5">
      <Show when={filters.length > 0}>
        <SegmentedChoice
          label={t('live.feed.filter')}
          options={filters.map((option) => ({
            value: option,
            label: t(FILTER_LABEL_KEY[option]),
          }))}
          selected={filter}
          onSelect={setFilter}
        />
      </Show>
      <Show when={shown.length === 0}>
        <p className="m-0 text-ink-3">{t('live.feed.empty')}</p>
      </Show>
      <Show when={shown.length > 0}>
        <ol
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The race events are the one list of this tab.
          className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-card p-0"
        >
          {shown.map((entry) => {
            const [who, what] = describeEntry(entry, t);
            return (
              <li
                key={entry.key}
                className="grid grid-cols-[48px_14px_minmax(0,1fr)] items-center gap-2 border-b border-line px-3 py-2 last:border-b-0"
              >
                <span className="font-mono text-[12px] tabular-nums text-ink-3">
                  {formatHourMinute(new Date(entry.at))}
                </span>
                <span
                  className={clsx(
                    'block h-3 w-3 rounded-full border-2',
                    DOT_CLASS_BY_KIND[entry.kind],
                  )}
                />
                <span className="min-w-0 break-words text-[14px]">
                  <b>{who}</b> {what}
                </span>
              </li>
            );
          })}
        </ol>
      </Show>
    </section>
  );
}
