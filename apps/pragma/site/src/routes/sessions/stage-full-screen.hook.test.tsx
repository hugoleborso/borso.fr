// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { type JSX } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { useStageFullScreen } from './stage-full-screen.hook';

const GEAR = '/sessions/1/gear';

function Probe(): JSX.Element {
  const { isFullScreen, isPickVisit, enter, enterByPicking, leave } = useStageFullScreen();
  const { pathname, search } = useLocation();
  const move = useNavigationType();
  return (
    <>
      <output>{`${String(isFullScreen)} ${move} ${pathname}${search}`}</output>
      <button type="button" onClick={enter}>
        enter
      </button>
      <output aria-label="visit">{String(isPickVisit)}</output>
      <button type="button" onClick={enterByPicking}>
        pick
      </button>
      <button type="button" onClick={leave}>
        leave
      </button>
    </>
  );
}

function renderAt(entry: string): void {
  render(
    <MemoryRouter initialEntries={['/sessions', entry]} initialIndex={1}>
      <Probe />
    </MemoryRouter>,
  );
}

function press(name: string): void {
  act(() => screen.getByRole('button', { name }).click());
}

function pressTwiceBeforeTheScreenMoves(name: string): void {
  act(() => {
    const button = screen.getByRole('button', { name });
    button.click();
    button.click();
  });
}

function readAddress(): string | null {
  return screen.getByRole('status', { name: '' }).textContent;
}

function readVisit(): string | null {
  return screen.getByRole('status', { name: 'visit' }).textContent;
}

// @FollowsBlueprint test-component-render
describe('useStageFullScreen', () => {
  afterEach(cleanup);

  it('adds an entry to the history, which the back gesture takes away', () => {
    renderAt(`${GEAR}?view=stage`);
    expect(readAddress()).toBe(`false POP ${GEAR}?view=stage`);
    press('enter');
    expect(readAddress()).toBe(`true PUSH ${GEAR}?view=stage&stage=full`);
    press('leave');
    expect(readAddress()).toBe(`false POP ${GEAR}?view=stage`);
  });

  it('adds one entry for a pick too, and knows it from the icon', () => {
    renderAt(GEAR);
    press('enter');
    expect(readVisit()).toBe('false');
    press('leave');
    press('pick');
    expect(readAddress()).toBe(`true PUSH ${GEAR}?stage=full`);
    expect(readVisit()).toBe('true');
    press('leave');
    expect(readAddress()).toBe(`false POP ${GEAR}`);
    expect(readVisit()).toBe('false');
  });

  it.each(['enter', 'pick'])('adds one entry for two quick touches on %s', (name) => {
    renderAt(GEAR);
    pressTwiceBeforeTheScreenMoves(name);
    expect(readAddress()).toBe(`true PUSH ${GEAR}?stage=full`);
    press('leave');
    expect(readAddress()).toBe(`false POP ${GEAR}`);
  });

  it('goes back once for two quick touches on leave', () => {
    renderAt(GEAR);
    press('enter');
    pressTwiceBeforeTheScreenMoves('leave');
    expect(readAddress()).toBe(`false POP ${GEAR}`);
  });

  it('keeps a second touch from the page behind once it has left', () => {
    renderAt(GEAR);
    press('enter');
    press('leave');
    const enterButton = screen.getByRole('button', { name: 'enter' });
    const touch = { bubbles: true, cancelable: true, detail: 1 };
    const areLetThrough = ['pointerdown', 'click'].map((eventName) => {
      const event = new MouseEvent(eventName, touch);
      Object.defineProperty(event, 'timeStamp', { value: performance.now() });
      return enterButton.dispatchEvent(event);
    });
    expect(areLetThrough).toEqual([false, false]);
    expect(readAddress()).toBe(`false POP ${GEAR}`);
  });

  it('stays on the concert when the full screen was opened from its address', () => {
    renderAt(`${GEAR}?view=stage&stage=full`);
    expect(readAddress()).toBe(`true POP ${GEAR}?view=stage&stage=full`);
    press('leave');
    expect(readAddress()).toBe(`false REPLACE ${GEAR}?view=stage`);
  });
});
