import type { EdgeLayout } from '@site/lib/board/board-layout.core';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';

interface EdgeGlowProps {
  readonly edge: EdgeLayout;
  readonly reach: 'open' | 'occupied' | 'chosen';
}

// @FollowsBlueprint atom-plain
export function EdgeGlow({ edge, reach }: EdgeGlowProps) {
  const { lampEdge } = MARK;
  const reached = (end: Point): Point => ({
    x: edge.middle.x + (end.x - edge.middle.x) * lampEdge.share,
    y: edge.middle.y + (end.y - edge.middle.y) * lampEdge.share,
  });
  const start = reached(edge.start);
  const end = reached(edge.end);
  const width = lampEdge[reach];
  return (
    <g strokeLinecap="round" data-edge-mark={reach}>
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        strokeWidth={HEX_RADIUS * width.halo}
        strokeOpacity={lampEdge.haloOpacity}
        className="stroke-lamp-halo"
      />
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        strokeWidth={HEX_RADIUS * width.core}
        strokeOpacity={lampEdge.coreOpacity}
        className="stroke-lamp"
      />
    </g>
  );
}
