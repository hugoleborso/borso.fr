import type { PortTrade } from '@domain/board/board.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { toneColour } from './board-drawing.utils';
import { selectResourceLabelKey } from '@site/lib/game-labels.core';
import { MARK } from './board-proportions.utils';

export interface PortPaint {
  readonly coin: string;
  readonly ink: string;
  readonly dot: string;
  readonly glyph: IconConcept | null;
}

const GENERIC_PAINT: PortPaint = {
  coin: 'var(--color-card-stock)',
  ink: 'var(--color-ink)',
  dot: 'var(--color-ink-soft)',
  glyph: null,
};

// @FollowsBlueprint core-appearance
export function readPortPaint(trade: PortTrade): PortPaint {
  if (trade.kind === 'generic') return GENERIC_PAINT;
  const base = `var(--color-tile-${trade.resource})`;
  return {
    coin: base,
    ink: toneColour(`var(--color-tile-${trade.resource}-side)`, MARK.port.inkTone),
    dot: base,
    glyph: `resource.${trade.resource}`,
  };
}

export function selectPortResourceKey(trade: PortTrade) {
  return trade.kind === 'resource' ? selectResourceLabelKey(trade.resource) : null;
}
