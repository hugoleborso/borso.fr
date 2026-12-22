import type { Board } from '@domain/board/board.types';
import { generateBoard } from '@domain/board/board-generation.core';
import { describe, expect, it } from 'vitest';
import { boxCoin, layOutBoard, measurePortTagWidth, PORT_TAG_HEIGHT } from './board-layout.core';
import { isOverlapping, type TagBox } from './figure-box.utils';
import { steerTagsClear } from './port-tag-steering.core';

function makeBoard(seatCount: 4 | 6, expansions: readonly 'sea'[]): Board {
  return generateBoard({ seatCount, expansions, mapLayout: 'generated', mapSeed: 'layout' });
}

// @FollowsBlueprint test-pure-unit
describe('steerTagsClear', () => {
  const layout = layOutBoard(makeBoard(6, []), { drawsSea: false, busyVertices: [] });
  const boxOfTag = (port: (typeof layout.ports)[number]): TagBox => ({
    centre: port.tag,
    width: measurePortTagWidth(port.trade),
    height: PORT_TAG_HEIGHT,
  });

  it('keeps the same layout while no tag rests in a kept-out zone', () => {
    expect(steerTagsClear(layout, [])).toBe(layout);
    const far: TagBox = { centre: { x: -9999, y: -9999 }, width: 1, height: 1 };
    expect(steerTagsClear(layout, [far])).toBe(layout);
  });

  it('moves each tag out of a kept-out zone, onto a free side of its coin, and leaves the others', () => {
    const [first, second, ...others] = layout.ports;
    if (first === undefined || second === undefined) throw new Error('no port');
    const zones = [boxOfTag(first), boxOfTag(second)];
    const steered = steerTagsClear(layout, zones);
    const [movedFirst, movedSecond, ...kept] = steered.ports;
    for (const moved of [movedFirst, movedSecond]) {
      if (moved === undefined) throw new Error('no port');
      expect(zones.some((zone) => isOverlapping(boxOfTag(moved), zone))).toBe(false);
      expect(isOverlapping(boxOfTag(moved), boxCoin(moved.coin))).toBe(false);
    }
    expect(movedFirst?.coin).toEqual(first.coin);
    expect(kept).toEqual(others);
    expect(steered.bounds).toBe(layout.bounds);
    const tags = steered.ports.map(boxOfTag);
    for (const [index, tag] of tags.entries()) {
      for (const other of tags.slice(index + 1)) expect(isOverlapping(tag, other)).toBe(false);
    }
  });

  it('never moves a tag onto a figure', () => {
    const [first] = layout.ports;
    if (first === undefined) throw new Error('no port');
    const zone = boxOfTag(first);
    const steer = (figureBoxes: readonly TagBox[]) => {
      const [port] = steerTagsClear({ ...layout, figureBoxes }, [zone]).ports;
      if (port === undefined) throw new Error('no port');
      return boxOfTag(port);
    };
    const figure = steer([]);
    expect(isOverlapping(steer([figure]), figure)).toBe(false);
  });

  it('never moves a tag onto the tag of another port', () => {
    const [first, second] = layout.ports;
    if (first === undefined || second === undefined) throw new Error('no port');
    const zone = boxOfTag(first);
    const alone = steerTagsClear(layout, [zone]).ports[0];
    if (alone === undefined) throw new Error('no port');
    const crowded = {
      ...layout,
      ports: layout.ports.map((port) => (port === second ? { ...port, tag: alone.tag } : port)),
    };
    const moved = steerTagsClear(crowded, [zone]).ports[0];
    if (moved === undefined) throw new Error('no port');
    expect(isOverlapping(boxOfTag(moved), boxOfTag({ ...second, tag: alone.tag }))).toBe(false);
  });
});
