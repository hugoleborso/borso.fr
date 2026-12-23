import type { EdgeLayout } from '@site/lib/board/board-layout.core';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface EdgeGlowProps {
  readonly edge: EdgeLayout;
  readonly reach: 'open' | 'occupied' | 'chosen';
}

// @FollowsBlueprint atom-plain
export function EdgeGlow({ edge, reach }: EdgeGlowProps) {
  const { lampEdge } = MARK;
  const half = HEX_RADIUS * lampEdge.half;
  const width = lampEdge[reach];
  return (
    <g
      transform={`translate(${edge.middle.x} ${edge.middle.y}) rotate(${edge.degrees})`}
      strokeLinecap="round"
      data-edge-mark={reach}
    >
      <line
        x1={-half}
        x2={half}
        strokeWidth={HEX_RADIUS * width.halo}
        strokeOpacity={lampEdge.haloOpacity}
        className="stroke-lamp-halo"
      />
      <line
        x1={-half}
        x2={half}
        strokeWidth={HEX_RADIUS * width.core}
        strokeOpacity={lampEdge.coreOpacity}
        className="stroke-lamp"
      />
    </g>
  );
}
