import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { RaceChart } from './RaceChart';

const RACE = {
  days: ['2027-01-01', '2027-01-02', '2027-01-03'],
  lines: [
    { memberId: 'm1', pseudo: 'Pantoufle', cumulativePoints: [0, 40, 80] },
    { memberId: 'm2', pseudo: 'Moustache', cumulativePoints: [10, 20, 60] },
  ],
};
const PRESSED = { clientX: 0, clientY: 200 };

function openPlot(): HTMLElement {
  render(<RaceChart race={RACE} ownMemberId="m1" />);
  const plot = screen.getByRole('slider').parentElement!;
  vi.spyOn(plot, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 400));
  return plot;
}

function readShownDay(): string | null {
  return screen.getByRole('slider').getAttribute('aria-valuetext');
}

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('RaceChart', () => {
  it('keeps its day under a finger that scrolls the page past it', () => {
    const plot = openPlot();
    fireEvent.pointerDown(plot, PRESSED);
    fireEvent.pointerMove(plot, { clientX: 4, clientY: 180 });
    fireEvent.pointerCancel(plot);
    expect(readShownDay()).toBe('Dimanche 3');
  });

  it('shows the day tapped, once the finger is up', () => {
    const plot = openPlot();
    fireEvent.pointerDown(plot, PRESSED);
    expect(readShownDay()).toBe('Dimanche 3');
    fireEvent.pointerUp(plot, PRESSED);
    expect(readShownDay()).toBe('Vendredi 1');
  });

  it('follows a finger that slides across, then wherever it goes', () => {
    const plot = openPlot();
    fireEvent.pointerDown(plot, PRESSED);
    fireEvent.pointerMove(plot, { clientX: 100, clientY: 210 });
    expect(readShownDay()).toBe('Samedi 2');
    fireEvent.pointerMove(plot, { clientX: 10, clientY: 390 });
    expect(readShownDay()).toBe('Vendredi 1');
  });

  it('follows the mouse again after a press released outside the chart', () => {
    const plot = openPlot();
    fireEvent.pointerDown(plot, PRESSED);
    fireEvent.pointerLeave(plot);
    fireEvent.pointerMove(plot, { clientX: 100, clientY: 390 });
    expect(readShownDay()).toBe('Samedi 2');
  });

  it('follows the mouse without a press', () => {
    fireEvent.pointerMove(openPlot(), { clientX: 100, clientY: 210 });
    expect(readShownDay()).toBe('Samedi 2');
  });
});
