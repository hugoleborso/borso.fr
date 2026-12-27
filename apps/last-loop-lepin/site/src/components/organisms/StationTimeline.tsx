import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { type NameSize, selectNameSize } from '../../lib/name-size.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import {
  listNamedTimelineNodes,
  type TimelineNodeState,
  type TimelineNode,
} from './station-timeline.core';
import { useTimelineNames } from './timeline-names.hook';

const POINT_GAP_PX = 4;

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

const NAME_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'font-mono text-[11px] leading-tight short:leading-none',
  long: 'font-display text-[11px] leading-[1.1] short:leading-none',
};

const HIDDEN_POINT_CLASS = 'min-w-1 shrink-[9999] basis-2';
const NAMED_POINT_CLASS_BY_SIZE: Readonly<Record<NameSize, string>> = {
  regular: 'min-w-0 grow basis-[min-content]',
  long: 'min-w-28 grow basis-[min-content]',
};

interface StationTimelineProps {
  readonly nodes: readonly TimelineNode[];
  readonly loopIndex: number;
}

// @FollowsBlueprint organism-presentational
export function StationTimeline({ nodes, loopIndex }: StationTimelineProps) {
  const { t } = useTranslation();
  const points = listNamedTimelineNodes(nodes, t).map(({ node, name, isAroundRunner }) => ({
    node,
    name,
    isAroundRunner,
    times: listPresent(node.passedAt).map((passedAt) => formatHourMinute(new Date(passedAt))),
  }));
  const { areAllShown, attachLine } = useTimelineNames(POINT_GAP_PX);
  return (
    <ol
      ref={attachLine}
      aria-label={t('timeline.label', { loop: loopIndex })}
      className="m-0 flex list-none p-0"
      style={{ gap: POINT_GAP_PX }}
    >
      {points.map(({ node, name, isAroundRunner, times }) => (
        <li
          key={node.key}
          className={clsx(
            'relative flex flex-col items-center gap-1 short:gap-0.5 text-center',
            selectLabel(
              areAllShown || isAroundRunner,
              NAMED_POINT_CLASS_BY_SIZE[selectNameSize(name)],
              HIDDEN_POINT_CLASS,
            ),
          )}
        >
          <span
            className={clsx(
              'block aspect-square w-full max-w-3.5 rounded-full',
              DOT_CLASS_BY_STATE[node.state],
            )}
          />
          <span
            data-point-name
            className={clsx(
              'w-full break-words font-semibold uppercase',
              NAME_CLASS_BY_SIZE[selectNameSize(name)],
              TEXT_CLASS_BY_STATE[node.state],
              { 'sr-only': !areAllShown && !isAroundRunner },
            )}
          >
            {name}
          </span>
          <span
            data-point-time
            className={clsx('font-mono text-[11px] leading-tight tabular-nums text-ink-3', {
              'sr-only': !areAllShown && !isAroundRunner,
            })}
          >
            {times}
          </span>
        </li>
      ))}
    </ol>
  );
}
