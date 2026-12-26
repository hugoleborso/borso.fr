import type { PortTrade } from '@domain/board/board.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { selectResourceLabelKey } from '@site/lib/game-labels.core';
import { toneColour } from './board-drawing.utils';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import type { Box } from './board-shape.utils';

export interface PortSign {
  readonly glyph: IconConcept;
  readonly paint: string;
  readonly ink: string;
}

export interface SailLayout {
  readonly rate: { readonly at: Point; readonly font: number };
  readonly sign: Box;
}

const HALF = 2;
const LINES_OF_GAP = 3;

// @FollowsBlueprint core-appearance
export function readPortSign(trade: PortTrade): PortSign | null {
  if (trade.kind === 'generic') return null;
  return {
    glyph: `resource.${trade.resource}`,
    paint: `var(--color-tile-${trade.resource})`,
    ink: toneColour(`var(--color-tile-${trade.resource}-side)`, MARK.port.inkTone),
  };
}

export function selectPortResourceKey(trade: PortTrade) {
  return trade.kind === 'resource' ? selectResourceLabelKey(trade.resource) : null;
}

export function layOutSail(
  port: { readonly ship: Point; readonly scale: number; readonly trade: PortTrade },
  smallestFont: number,
): SailLayout {
  const { sail, font: drawnFont, genericFont, widestFont, digitHeight, signGap } = MARK.port;
  const unit = HEX_RADIUS * port.scale;
  const centre = { x: port.ship.x + unit * sail.shift, y: port.ship.y + unit * sail.drop };
  const isGeneric = port.trade.kind === 'generic';
  const leastFont = Math.min(smallestFont, unit * widestFont);
  const font = Math.max(unit * (isGeneric ? genericFont : drawnFont), leastFont);
  const gap = unit * signGap;
  const height = unit * sail.height;
  const line = font * digitHeight;
  const signHeight = height - line - gap * LINES_OF_GAP;
  const bottom = centre.y + height / HALF;
  return {
    rate: { at: isGeneric ? centre : { x: centre.x, y: bottom - gap - line / HALF }, font },
    sign: {
      centre: { x: centre.x, y: bottom - height + gap + signHeight / HALF },
      width: unit * sail.width - gap * HALF,
      height: signHeight,
    },
  };
}
