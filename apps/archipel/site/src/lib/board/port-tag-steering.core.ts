import {
  type BoardLayout,
  boxCoin,
  measurePortTagWidth,
  PORT_TAG_HEIGHT,
  placePortTag,
  type PortLayout,
} from './board-layout.core';
import { isOverlapping, type TagBox } from './figure-box.utils';

// @FollowsBlueprint core-view-projection
export function steerTagsClear(layout: BoardLayout, keepOuts: readonly TagBox[]): BoardLayout {
  const boxOf = (port: PortLayout): TagBox => ({
    centre: port.tag,
    width: measurePortTagWidth(port.trade),
    height: PORT_TAG_HEIGHT,
  });
  const isBlocked = (port: PortLayout) => keepOuts.some((zone) => isOverlapping(boxOf(port), zone));
  if (!layout.ports.some(isBlocked)) return layout;
  const taken: TagBox[] = [
    ...layout.ports.map((port) => boxCoin(port.coin)),
    ...layout.ports.map(boxOf),
    ...layout.figureBoxes,
    ...keepOuts,
  ];
  const ports = layout.ports.map((port) => {
    if (!isBlocked(port)) return port;
    const width = measurePortTagWidth(port.trade);
    const tag = placePortTag({
      coin: port.coin,
      width,
      bounds: layout.bounds,
      landCentres: layout.landCentres,
      taken,
    });
    taken.push({ centre: tag, width, height: PORT_TAG_HEIGHT });
    return { ...port, tag };
  });
  return { ...layout, ports };
}
