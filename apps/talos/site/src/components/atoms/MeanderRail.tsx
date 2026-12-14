import type { JSX } from 'react';
import { composeClassName } from './class-name.utils';

export type MeanderLane = 'inner' | 'outer';
export type MeanderTone = 'now' | 'ahead';
export type MeanderStretch = 'only' | 'first' | 'middle' | 'last';

export interface MeanderRailProps {
  readonly lane: MeanderLane;
  readonly tone: MeanderTone;
  readonly stretch: MeanderStretch;
}

const LANE_POSITION: Readonly<Record<MeanderLane, string>> = {
  inner: 'left-[19px]',
  outer: 'left-[25px]',
};

const TONE_COLOR: Readonly<Record<MeanderTone, string>> = {
  now: 'bg-meander-now',
  ahead: 'bg-meander',
};

const STRETCH_SPAN: Readonly<Record<MeanderStretch, string | null>> = {
  only: null,
  first: 'top-5 -bottom-px',
  middle: '-top-px -bottom-px',
  last: '-top-px h-[21px]',
};

const STRETCH_TURNS: Readonly<Record<MeanderStretch, boolean>> = {
  only: false,
  first: false,
  middle: true,
  last: true,
};

// @FollowsBlueprint atom-plain
export function MeanderRail({ lane, tone, stretch }: MeanderRailProps): JSX.Element {
  const span = STRETCH_SPAN[stretch];
  const hasTurn = STRETCH_TURNS[stretch];
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-11">
      {span === null ? null : (
        <span
          data-meander-line={stretch}
          className={composeClassName(
            'absolute w-[2px]',
            span,
            LANE_POSITION[lane],
            TONE_COLOR[tone],
          )}
        />
      )}
      {hasTurn ? (
        <span
          className={composeClassName('absolute -top-px left-[19px] w-2 h-[2px]', TONE_COLOR[tone])}
        />
      ) : null}
    </span>
  );
}
