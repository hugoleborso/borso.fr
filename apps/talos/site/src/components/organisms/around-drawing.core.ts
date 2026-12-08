import type { PlacedNeighbour } from './around-placement.core';
import { selectLinkColorVariable } from './knowledge-graph.core';

export interface NodeLook {
  readonly radius: number;
  readonly opacity: number;
  readonly isOutlined: boolean;
}

export interface LinkLook {
  readonly colorVariable: string;
  readonly opacity: number;
  readonly width: number;
  readonly dash: readonly number[] | null;
}

export interface LabelPlace {
  readonly x: number;
  readonly y: number;
  readonly align: 'center' | 'left' | 'right';
}

export interface NodeRole {
  readonly isCentre: boolean;
  readonly isShown: boolean;
  readonly isPicked: boolean;
  readonly degree: number;
}

const CENTRE_RADIUS = 7;
const SHOWN_RADIUS = 4.5;
const BACKGROUND_BASE_RADIUS = 1.6;
const BACKGROUND_DEGREE_FACTOR = 0.5;
const BACKGROUND_OPACITY = 0.16;
const CENTRE_LINK_OPACITY = 0.8;
const CLOSED_LINK_OPACITY = 0.6;
const BACKGROUND_LINK_OPACITY = 0.08;
const CENTRE_LINK_WIDTH = 1.6;
const BACKGROUND_LINK_WIDTH = 0.6;
const DASH_LENGTH = 3;
const CLOSED_LINK_DASH: readonly number[] = [DASH_LENGTH, DASH_LENGTH];
const LABEL_GAP_PX = 5;
const LABEL_BELOW_GAP_PX = 3;
const LABEL_LIFT_FACTOR = 0.6;
const LABEL_ABOVE_FACTOR = 2.4;
const VERTICAL_COSINE_LIMIT = 0.25;
const ROLE_LIMIT = 34;
const CROWDED_ROLE_LIMIT = 24;
const CROWDED_THRESHOLD = 13;
const ROLE_SEPARATOR = ' · ';
const ELLIPSIS = '…';
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const RGB_COLOR_PATTERN = /^rgb\((.*)\)$/;
const ALPHA_SCALE = 255;
const HEX_RADIX = 16;
const TWO_DIGITS = 2;

// @FollowsBlueprint core-view-projection
export function selectNodeLook(role: NodeRole): NodeLook {
  const isInFocus = role.isCentre || role.isShown;
  return {
    radius: role.isCentre
      ? CENTRE_RADIUS
      : role.isShown
        ? SHOWN_RADIUS
        : BACKGROUND_BASE_RADIUS + Math.sqrt(role.degree) * BACKGROUND_DEGREE_FACTOR,
    opacity: isInFocus ? 1 : BACKGROUND_OPACITY,
    isOutlined: role.isCentre || role.isPicked,
  };
}

export function selectLinkLook(
  ends: { readonly source: string; readonly target: string; readonly isClosed: boolean },
  centreId: string | null,
  shownIds: ReadonlySet<string>,
): LinkLook {
  const isInView = (id: string): boolean => id === centreId || shownIds.has(id);
  const hasCentreEnd = ends.source === centreId || ends.target === centreId;
  const isTouchingCentre = hasCentreEnd && isInView(ends.source) && isInView(ends.target);
  const isDashed = isTouchingCentre && ends.isClosed;
  return {
    colorVariable: selectLinkColorVariable(isDashed),
    opacity: isTouchingCentre
      ? ends.isClosed
        ? CLOSED_LINK_OPACITY
        : CENTRE_LINK_OPACITY
      : BACKGROUND_LINK_OPACITY,
    width: hasCentreEnd ? CENTRE_LINK_WIDTH : BACKGROUND_LINK_WIDTH,
    dash: isDashed ? CLOSED_LINK_DASH : null,
  };
}

export function placeLabel(
  node: { readonly x: number; readonly y: number },
  placed: Pick<PlacedNeighbour, 'angle'>,
  radius: number,
  fontSize: number,
  scale: number,
): LabelPlace {
  const cosine = Math.cos(placed.angle);
  const sine = Math.sin(placed.angle);
  if (Math.abs(cosine) < VERTICAL_COSINE_LIMIT) {
    return {
      x: node.x,
      y:
        // Stryker disable next-line EqualityOperator: equivalent mutant, a label placed above or below has a cosine near 0, so its sine is near 1 or -1 and never 0.
        sine < 0
          ? node.y - radius - fontSize * LABEL_ABOVE_FACTOR
          : node.y + radius + LABEL_BELOW_GAP_PX / scale,
      align: 'center',
    };
  }
  const reach = radius + LABEL_GAP_PX / scale;
  return {
    x: node.x + cosine * reach,
    y: node.y + sine * reach - fontSize * LABEL_LIFT_FACTOR,
    // Stryker disable next-line EqualityOperator: equivalent mutant, a label placed beside its node has a cosine of 0.25 or more in size, never 0.
    align: cosine > 0 ? 'left' : 'right',
  };
}

export function joinRoleLine(role: string, dateLine: string): string {
  return [role, dateLine].filter((part) => part !== '').join(ROLE_SEPARATOR);
}

export function selectPickedId(pickedId: string | null, centreId: string | null): string | null {
  return pickedId === centreId ? null : pickedId;
}

export function cutRoleLine(role: string, dateLine: string, shownCount: number): string {
  const line = joinRoleLine(role, dateLine);
  const limit = shownCount > CROWDED_THRESHOLD ? CROWDED_ROLE_LIMIT : ROLE_LIMIT;
  return line.length > limit ? `${line.slice(0, limit - 1)}${ELLIPSIS}` : line;
}

export function fadeColor(color: string, opacity: number): string {
  if (HEX_COLOR_PATTERN.test(color)) {
    const alpha = Math.round(opacity * ALPHA_SCALE)
      .toString(HEX_RADIX)
      .padStart(TWO_DIGITS, '0');
    return `${color}${alpha}`;
  }
  return color.replace(RGB_COLOR_PATTERN, `rgba($1, ${String(opacity)})`);
}
