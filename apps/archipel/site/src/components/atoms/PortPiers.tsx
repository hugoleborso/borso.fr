import { memo } from 'react';
import { toneColour } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS } from '@site/lib/board/board-geometry.core';
import { formatPiers } from '@site/lib/board/board-pier.utils';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { formatGroundPlane, measureRise } from '@site/lib/board/board-tilt.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';

interface PortPiersProps {
  readonly port: PortLayout;
}

const { pier } = MARK.port;
const DECK = 'var(--color-frame-wood-light)';
const LAYERS = [
  {
    name: 'shadow',
    at: { x: HEX_RADIUS * pier.shadowShift.x, y: HEX_RADIUS * pier.shadowShift.y },
    colour: 'var(--color-piece-shadow)',
    opacity: pier.shadowOpacity,
    dash: undefined,
  },
  {
    name: 'side',
    at: { x: 0, y: measureRise(HEX_RADIUS * pier.thickness) },
    colour: 'var(--color-parchment-drop)',
    opacity: 1,
    dash: undefined,
  },
  {
    name: 'joints',
    at: { x: 0, y: 0 },
    colour: 'var(--color-frame-wood)',
    opacity: 1,
    dash: undefined,
  },
  {
    name: 'planks',
    at: { x: 0, y: 0 },
    colour: toneColour(DECK, pier.deckTone),
    opacity: 1,
    dash: `${HEX_RADIUS * pier.plank} ${HEX_RADIUS * pier.joint}`,
  },
] as const;

// @FollowsBlueprint atom-plain
export const PortPiers = memo(function PortPiers({ port }: PortPiersProps) {
  const piers = formatPiers(port);
  return (
    <g strokeWidth={HEX_RADIUS * pier.width} data-testid="port-piers">
      {LAYERS.map(({ name, at, colour, opacity, dash }) => (
        <path
          key={name}
          d={piers.join('')}
          transform={formatGroundPlane(at)}
          strokeDasharray={dash}
          strokeOpacity={opacity}
          style={{ stroke: colour }}
        />
      ))}
    </g>
  );
});
