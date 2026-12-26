import type { PortTrade } from '@domain/board/board.types';
import { selectResourceLabelKey } from '@site/lib/game-labels.core';
import { HEX_RADIUS, type Point } from './board-geometry.core';
import { MARK } from './board-proportions.utils';
import { type Shape, traceRoundedBox } from './board-shape.utils';
import { measureRise, SEEN_DEPTH } from './board-tilt.utils';
import type { SignPicture } from './tile-atlas.core';

export interface MooredSign {
  readonly sign: Point;
  readonly scale: number;
}

export interface SignLayout {
  readonly face: Point;
  readonly rate: { readonly at: Point; readonly font: number };
  readonly icon: { readonly at: Point; readonly size: number };
}

const HALF = 2;

// @FollowsBlueprint core-appearance
export function readSignPicture(trade: PortTrade): SignPicture {
  return trade.kind === 'generic' ? 'sign-generic' : `sign-${trade.resource}`;
}

export function selectPortResourceKey(trade: PortTrade) {
  return trade.kind === 'resource' ? selectResourceLabelKey(trade.resource) : null;
}

export function measureSignRadius(scale: number): number {
  return HEX_RADIUS * MARK.port.radius * scale;
}

export function measureNearestBerth(scale: number): number {
  return measureSignRadius(scale) + HEX_RADIUS * MARK.port.offCoast;
}

export function traceSign({ sign, scale }: MooredSign): Shape {
  const radius = measureSignRadius(scale);
  const top = sign.y + measureRise(HEX_RADIUS * scale * MARK.port.faceDrop) - radius * SEEN_DEPTH;
  const bottom =
    sign.y + measureRise(HEX_RADIUS * scale * MARK.port.waterDrop) + radius * SEEN_DEPTH;
  const centre = { x: sign.x, y: (top + bottom) / HALF };
  return traceRoundedBox({ centre, width: radius * HALF, height: bottom - top }, radius);
}

export function layOutSign(
  { sign, scale, trade }: MooredSign & { readonly trade: PortTrade },
  smallestFont: number,
): SignLayout {
  const { faceDrop, digitHeight, widestFont, generic, resource } = MARK.port;
  const radius = measureSignRadius(scale);
  const isGeneric = trade.kind === 'generic';
  const { font: drawnFont, baseline } = isGeneric ? generic : resource;
  const drawn = radius * drawnFont;
  const font = Math.max(drawn, Math.min(smallestFont, radius * widestFont));
  const face = { x: sign.x, y: sign.y + measureRise(HEX_RADIUS * scale * faceDrop) };
  const size = radius * resource.icon - (font - drawn) * digitHeight;
  return {
    face,
    rate: { at: { x: face.x, y: face.y + radius * baseline }, font },
    icon: { at: { x: face.x - size / HALF, y: face.y - radius * resource.iconTop }, size },
  };
}
