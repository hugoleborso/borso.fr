import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import {
  listNamedTimelineNodes,
  type TimelineNameReach,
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

const NODE_CLASS_BY_REACH: Readonly<Record<TimelineNameReach, string>> = {
  'every-screen': 'min-w-0 grow basis-[min-content]',
  'wide-screens':
    'min-w-1 shrink-[9999] basis-2 xl:min-w-0 xl:shrink xl:grow xl:basis-[min-content]',
  'screen-readers': 'min-w-1 shrink-[9999] basis-2',
};

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'font-mono text-[11px] leading-tight',
  long: 'font-display text-[11px] leading-[1.1]',
};

const TEXT_CLASS_BY_REACH: Readonly<Record<TimelineNameReach, string>> = {
  'every-screen': '',
  'wide-screens': 'max-xl:sr-only',
  'screen-readers': 'sr-only',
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
      className="m-0 flex list-none gap-1 p-0"
    >
      {listNamedTimelineNodes(nodes, t).map(({ node, name, reach }) => (
        <li
          key={node.key}
          className={clsx(
            'relative flex flex-col items-center gap-1 text-center',
            NODE_CLASS_BY_REACH[reach],
          )}
        >
          <span
            className={clsx(
              'block aspect-square w-full max-w-3.5 rounded-full',
              DOT_CLASS_BY_STATE[node.state],
            )}
          />
          <span
            className={clsx(
              'w-full break-words font-semibold uppercase',
              NAME_CLASS_BY_SIZE[selectNameSize(name)],
              TEXT_CLASS_BY_STATE[node.state],
              TEXT_CLASS_BY_REACH[reach],
            )}
          >
            {name}
          </span>
          <span
            className={clsx(
              'font-mono text-[11px] leading-tight tabular-nums text-ink-3',
              TEXT_CLASS_BY_REACH[reach],
            )}
          >
            {listPresent(node.passedAt).map((passedAt) => formatHourMinute(new Date(passedAt)))}
          </span>
        </li>
      ))}
    </ol>
  );
}
