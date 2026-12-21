import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { readTileGradientId } from '@site/lib/board/board-drawing.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';

const PAINTED_LOOKS = ['wood', 'brick', 'wheat', 'wool', 'ore', 'desert', 'gold'] as const;
const GRADIENT_CENTRE_Y = 0.45;
const GRADIENT_REACH = 0.6;
const GRADIENT_FLAT_UNTIL = 0.55;
const KEYLINE_ALPHA_STEPS = '0 0 0 1 1';
const FILTER_MARGIN = '-40%';
const FILTER_SPAN = '180%';

export const SOFT_FILTER_ID = 'board-soft';
export const KEYLINE_FILTER_ID = 'board-keyline';

// @FollowsBlueprint atom-plain
export function BoardDefs() {
  const { filter } = MARK;
  return (
    <defs>
      {PAINTED_LOOKS.map((look) => (
        <radialGradient
          key={look}
          id={readTileGradientId(look)}
          cx="0.5"
          cy={GRADIENT_CENTRE_Y}
          r={GRADIENT_REACH}
        >
          <stop offset={GRADIENT_FLAT_UNTIL} style={{ stopColor: `var(--color-tile-${look})` }} />
          <stop offset="1" style={{ stopColor: `var(--color-tile-${look}-side)` }} />
        </radialGradient>
      ))}
      <filter
        id={SOFT_FILTER_ID}
        x={FILTER_MARGIN}
        y={FILTER_MARGIN}
        width={FILTER_SPAN}
        height={FILTER_SPAN}
      >
        <feGaussianBlur stdDeviation={HEX_RADIUS * filter.blur} />
      </filter>
      <filter
        id={KEYLINE_FILTER_ID}
        x={FILTER_MARGIN}
        y={FILTER_MARGIN}
        width={FILTER_SPAN}
        height={FILTER_SPAN}
      >
        <feComponentTransfer in="SourceAlpha" result="solid">
          <feFuncA type="discrete" tableValues={KEYLINE_ALPHA_STEPS} />
        </feComponentTransfer>
        <feMorphology
          in="solid"
          operator="dilate"
          radius={HEX_RADIUS * filter.keylineSpread}
          result="fat"
        />
        <feFlood style={{ floodColor: 'var(--color-piece-keyline)' }} />
        <feComposite in2="fat" operator="in" result="key" />
        <feOffset
          in="fat"
          dx={HEX_RADIUS * filter.dropShift.x}
          dy={HEX_RADIUS * filter.dropShift.y}
          result="shifted"
        />
        <feGaussianBlur in="shifted" stdDeviation={HEX_RADIUS * filter.dropBlur} result="blurred" />
        <feFlood
          style={{ floodColor: 'var(--color-piece-shadow)', floodOpacity: filter.dropOpacity }}
        />
        <feComposite in2="blurred" operator="in" result="drop" />
        <feMerge>
          <feMergeNode in="drop" />
          <feMergeNode in="key" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
}
