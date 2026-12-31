// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { readMessageSpot, subscribeToMessageSpots, trackMessageSpot } from './message-spot.adapter';

// @FollowsBlueprint test-pure-unit
describe('the spot of a message on a page', () => {
  it('is the last one shown, and the one before once that one leaves', () => {
    const [first, second] = [document.createElement('div'), document.createElement('div')];
    const leaveFirst = trackMessageSpot(first);
    const leaveSecond = trackMessageSpot(second);
    expect(readMessageSpot()).toBe(second);
    leaveSecond();
    expect(readMessageSpot()).toBe(first);
    leaveFirst();
    expect(readMessageSpot()).toBeNull();
  });

  it('is told to each reader as it comes and leaves, until it stops reading', () => {
    const onChange = vi.fn();
    const stop = subscribeToMessageSpots(onChange);
    const leave = trackMessageSpot(document.createElement('div'));
    expect(onChange).toHaveBeenCalledTimes(1);
    leave();
    expect(onChange).toHaveBeenCalledTimes(2);
    stop();
    trackMessageSpot(document.createElement('div'))();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('is none when React attaches nothing', () => {
    trackMessageSpot(null)();
    expect(readMessageSpot()).toBeNull();
  });
});
