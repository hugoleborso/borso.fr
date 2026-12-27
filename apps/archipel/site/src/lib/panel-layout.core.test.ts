import { describe, expect, it } from 'vitest';
import { layOutPanels } from './panel-layout.core';

const SEATED = { isSpectating: false, isStacked: false };
const SPECTATING = { isSpectating: true, isStacked: false };

// @FollowsBlueprint test-pure-unit
describe('layOutPanels', () => {
  it('shows a spectator a square of four panels and three per row otherwise', () => {
    expect(layOutPanels(4, SPECTATING).perRow).toBe(2);
    expect(layOutPanels(4, SEATED).perRow).toBe(3);
    expect(layOutPanels(5, SPECTATING).perRow).toBe(3);
  });

  it('gives the whole row to fewer panels than a row holds', () => {
    expect(layOutPanels(2, SEATED).perRow).toBe(2);
  });

  it('stacks the panels of a wide table at every height', () => {
    expect(layOutPanels(5, { isSpectating: false, isStacked: true })).toEqual({
      perRow: 1,
      isOneRowWhenShort: false,
    });
  });

  it('brings only the opponents of a player from two rows to one in a short window', () => {
    expect(layOutPanels(3, SEATED).isOneRowWhenShort).toBe(false);
    expect(layOutPanels(4, SEATED).isOneRowWhenShort).toBe(true);
    expect(layOutPanels(5, SEATED).isOneRowWhenShort).toBe(true);
    expect(layOutPanels(6, SPECTATING).isOneRowWhenShort).toBe(false);
  });
});
