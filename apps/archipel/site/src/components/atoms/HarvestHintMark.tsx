import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface HarvestHintMarkProps {
  readonly at: Point;
  readonly score: number;
  readonly isBest: boolean;
}

const HIDDEN = 0;

// @FollowsBlueprint atom-plain
export function HarvestHintMark({ at, score, isBest }: HarvestHintMarkProps) {
  const { hint } = MARK;
  const radius = HEX_RADIUS * (isBest ? hint.best : hint.plain);
  return (
    <g data-hint={isBest ? 'best' : 'plain'}>
      <circle
        cx={at.x}
        cy={at.y}
        r={HEX_RADIUS * hint.glow}
        opacity={isBest ? hint.glowOpacity : HIDDEN}
        style={{ fill: 'var(--color-gold)' }}
      />
      <circle
        cx={at.x}
        cy={at.y}
        r={radius}
        strokeWidth={HEX_RADIUS * hint.stroke}
        style={{
          fill: isBest ? 'var(--color-gold)' : 'var(--color-on-dark)',
          stroke: isBest ? 'var(--color-gold-deep)' : 'var(--color-ink)',
        }}
      />
      <text
        x={at.x}
        y={at.y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={HEX_RADIUS * hint.font}
        className="font-display"
        style={{ fill: isBest ? 'var(--color-gold-ink)' : 'var(--color-ink)' }}
      >
        {score}
      </text>
    </g>
  );
}
