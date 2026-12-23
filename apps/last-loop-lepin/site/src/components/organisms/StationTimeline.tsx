import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { listPresent } from '../../lib/optional.utils';
import {
  nameTimelineNode,
  type TimelineNodeState,
  type TimelineNode,
} from './station-timeline.core';

const DOT_CLASS_BY_STATE: Readonly<Record<TimelineNodeState, string>> = {
  passed: 'border-2 border-forest bg-forest',
  next: 'border-[3px] border-rust bg-card',
  ahead: 'border-2 border-line bg-card',
};

const TEXT_CLASS_BY_STATE: Readonly<Record<TimelineNodeState, string>> = {
  passed: 'text-ink',
  next: 'text-rust',
  ahead: 'text-ink-3',
};

interface StationTimelineProps {
  readonly nodes: readonly TimelineNode[];
  readonly loopIndex: number;
}

// @FollowsBlueprint organism-presentational
export function StationTimeline({ nodes, loopIndex }: StationTimelineProps) {
  const { t } = useTranslation();
  return (
    <ol
      aria-label={t('timeline.label', { loop: loopIndex })}
      className="m-0 grid list-none auto-cols-fr grid-flow-col gap-1 p-0"
    >
      {nodes.map((node) => (
        <li key={node.key} className="flex min-w-0 flex-col items-center gap-1 text-center">
          <span
            className={clsx('block h-3.5 w-3.5 rounded-full', DOT_CLASS_BY_STATE[node.state])}
          />
          <span
            className={clsx(
              'line-clamp-2 w-full break-words font-mono text-[11px] font-semibold uppercase leading-tight',
              TEXT_CLASS_BY_STATE[node.state],
            )}
          >
            {nameTimelineNode(node, t)}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-ink-3">
            {listPresent(node.passedAt).map((passedAt) => formatHourMinute(new Date(passedAt)))}
          </span>
        </li>
      ))}
    </ol>
  );
}
