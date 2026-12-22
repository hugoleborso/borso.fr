import type { BoardLayout, Bounds, PortLayout } from './board-layout.core';
import { isOverlapping, type TagBox } from './figure-box.utils';
import {
  boxCoin,
  isMostlyAtSea,
  isTagInside,
  measurePortTagWidth,
  placePortTag,
  PORT_TAG_HEIGHT,
} from './port-tag-placing.core';

export interface TagRoom {
  readonly frame: Bounds;
  readonly tagScale: number;
  readonly tokenRadius: number;
}

export function boxPortTag(port: PortLayout): TagBox {
  return {
    centre: port.tag,
    width: measurePortTagWidth(port.trade) * port.tagScale,
    height: PORT_TAG_HEIGHT * port.tagScale,
  };
}

const HALF = 2;

export function boxNumbers(layout: BoardLayout, tokenRadius: number): TagBox[] {
  const side = tokenRadius * HALF;
  return layout.tiles
    .filter((tile) => tile.numberToken !== null)
    .map(({ centre }) => ({ centre, width: side, height: side }));
}

// @FollowsBlueprint core-view-projection
export function steerTagsClear(
  layout: BoardLayout,
  keepOuts: readonly TagBox[],
  room: TagRoom = { frame: layout.bounds, tagScale: 1, tokenRadius: 0 },
): BoardLayout {
  const numbers = boxNumbers(layout, room.tokenRadius);
  const grown = layout.ports.map((port) => ({ ...port, tagScale: room.tagScale }));
  const fixed = [...grown.map((port) => boxCoin(port.coin)), ...layout.figureBoxes, ...keepOuts];
  const isBlocked = (port: PortLayout, index: number) => {
    const box = boxPortTag(port);
    const others = grown.filter((_, other) => other < index).map(boxPortTag);
    return (
      !isTagInside(box, room.frame) ||
      !isMostlyAtSea(box, layout.landCentres) ||
      [...fixed, ...numbers, ...others].some((other) => isOverlapping(box, other))
    );
  };
  const blocked = new Set(grown.filter(isBlocked));
  if (blocked.size === 0 && room.tagScale === 1) return layout;
  const taken = [...fixed, ...grown.filter((port) => !blocked.has(port)).map(boxPortTag)];
  const coins = layout.ports.map((port) => port.coin);
  const ports = grown.map((port) => {
    if (!blocked.has(port)) return port;
    const { width, height } = boxPortTag(port);
    const tag = placePortTag({
      coin: port.coin,
      width,
      height,
      bounds: room.frame,
      landCentres: layout.landCentres,
      taken,
      numbers,
      coins,
    });
    taken.push({ centre: tag, width, height });
    return { ...port, tag };
  });
  return { ...layout, ports };
}
