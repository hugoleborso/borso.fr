/** @Feature standings */

import { clsx } from 'clsx';
import { type PointerEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatWeekday } from '../../lib/day-label.utils';
import type { Race } from '../../lib/queries/standings.queries';
import { Panel } from '../atoms/Panel';
import {
  isFollowingPointer,
  type LineRole,
  type PointerSpot,
  listGridValues,
  placeDay,
  placeLabels,
  placePoints,
  readPlot,
  selectLineRole,
  selectNearestRival,
  selectScaleTop,
  traceLine,
} from './race-chart.utils';

const LOOK_BY_ROLE: Readonly<
  Record<LineRole, { readonly line: string; readonly dot: string; readonly label: string }>
> = {
  own: { line: 'stroke-brick stroke-4', dot: 'bg-brick size-3 z-2', label: 'font-extrabold' },
  rival: { line: 'stroke-ink stroke-3', dot: 'bg-ink size-2.5 z-1', label: 'font-bold' },
  other: {
    line: 'stroke-ink-faint stroke-[1.5]',
    dot: 'bg-ink-faint size-2',
    label: 'font-medium text-ink-mute',
  },
};

const LONGEST_NAME_AT_FULL_SIZE = 12;
const DRAWING_ORDER: readonly LineRole[] = ['other', 'rival', 'own'];

interface RaceChartProps {
  readonly race: Race;
  readonly ownMemberId: string;
}

// @FollowsBlueprint organism-presentational
export function RaceChart({ race, ownMemberId }: RaceChartProps) {
  const { t } = useTranslation();
  const [pickedDayIndex, setPickedDayIndex] = useState<number | null>(null);
  const [pickedRivalId, setPickedRivalId] = useState<string | null>(null);

  const pressedAt = useRef<PointerSpot | null>(null);

  const lastDayIndex = race.days.length - 1;
  const dayIndex = pickedDayIndex ?? lastDayIndex;
  const leadingRival = race.lines.find((line) => line.memberId !== ownMemberId);
  const rivalId = pickedRivalId ?? leadingRival?.memberId ?? null;
  const scaleTop = selectScaleTop(race);
  const dayLabel = formatWeekday(race.days[dayIndex] ?? '');
  const labels = placeLabels(race, dayIndex, scaleTop, [ownMemberId, rivalId]);
  const dayLeft = `${placeDay(dayIndex, race.days.length)}%`;

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    pressedAt.current = null;
    const box = event.currentTarget.getBoundingClientRect();
    const reading = readPlot(box, event, race.days.length);
    setPickedDayIndex(reading.dayIndex);
    setPickedRivalId(selectNearestRival(race, reading, scaleTop, ownMemberId));
  };

  const press = ({ clientX, clientY }: PointerEvent<HTMLDivElement>) => {
    pressedAt.current = { clientX, clientY };
  };
  const slide = (event: PointerEvent<HTMLDivElement>) => {
    const isFollowing = isFollowingPointer(pressedAt.current, event);
    if (isFollowing) follow(event);
  };
  const release = () => {
    pressedAt.current = null;
  };

  return (
    <Panel>
      <p className="text-[0.9375rem] leading-tight font-bold">{dayLabel}</p>
      <div className="relative mt-2 mb-3 flex min-h-60 flex-auto">
        <div
          className="relative flex-1 cursor-crosshair touch-pan-y border-b-2 border-ink has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-ink"
          onPointerDown={press}
          onPointerMove={slide}
          onPointerCancel={release}
          onPointerLeave={release}
          onPointerUp={follow}
        >
          {listGridValues(scaleTop).map((value) => (
            <span
              key={value}
              className="absolute inset-x-0 border-t border-line text-xs leading-none text-ink-mute"
              style={{ top: `${placePoints(value, scaleTop)}%` }}
            >
              <span className="absolute top-1">{value}</span>
            </span>
          ))}
          <span
            aria-hidden="true"
            className="absolute inset-y-0 border-l border-ink-faint"
            style={{ left: dayLeft }}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            {DRAWING_ORDER.flatMap((role) =>
              race.lines
                .filter((line) => selectLineRole(line.memberId, ownMemberId, rivalId) === role)
                .map((line) => (
                  <polyline
                    key={line.memberId}
                    points={traceLine(line.cumulativePoints, scaleTop)}
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    className={LOOK_BY_ROLE[role].line}
                  />
                )),
            )}
          </svg>
          {labels.map(({ memberId, markTop }) => (
            <span
              key={memberId}
              aria-hidden="true"
              className={clsx(
                'absolute -translate-1/2 rounded-full ring-2 ring-paper',
                LOOK_BY_ROLE[selectLineRole(memberId, ownMemberId, rivalId)].dot,
              )}
              style={{ left: dayLeft, top: `${markTop}%` }}
            />
          ))}
          <input
            type="range"
            min={0}
            max={lastDayIndex}
            value={dayIndex}
            aria-label={t('standings.race-day')}
            aria-valuetext={dayLabel}
            onChange={(event) => {
              setPickedDayIndex(event.target.valueAsNumber);
            }}
            className="pointer-events-none absolute inset-0 size-full opacity-0"
          />
        </div>
        <ol className="relative w-37 shrink-0 lg:w-48">
          {labels.map(({ memberId, pseudo, points, labelTop }) => {
            const role = selectLineRole(memberId, ownMemberId, rivalId);
            return (
              <li
                key={memberId}
                className={clsx(
                  'absolute right-0 left-3 flex -translate-y-1/2 items-baseline gap-2 text-sm leading-none',
                  LOOK_BY_ROLE[role].label,
                )}
                style={{ top: `${labelTop}%` }}
              >
                <span
                  className={clsx(
                    'min-w-0 truncate leading-tight',
                    pseudo.length > LONGEST_NAME_AT_FULL_SIZE
                      ? 'text-[0.6875rem] lg:text-sm'
                      : null,
                  )}
                >
                  {pseudo}
                </span>
                <span className="ml-auto font-display text-base leading-none font-normal text-ink">
                  {points}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </Panel>
  );
}
