import { act, cleanup, render, screen } from '@testing-library/react';
import { type JSX } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { useStageFullScreen } from './stage-full-screen.hook';

const GEAR = '/sessions/1/gear';

function Probe(): JSX.Element {
  const { isFullScreen, enter, leave } = useStageFullScreen();
  const { pathname, search } = useLocation();
  const move = useNavigationType();
  return (
    <>
      <output>{`${String(isFullScreen)} ${move} ${pathname}${search}`}</output>
      <button type="button" onClick={enter}>
        enter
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

function readAddress(): string | null {
  return screen.getByRole('status').textContent;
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

  it('stays on the concert when the full screen was opened from its address', () => {
    renderAt(`${GEAR}?view=stage&stage=full`);
    expect(readAddress()).toBe(`true POP ${GEAR}?view=stage&stage=full`);
    press('leave');
    expect(readAddress()).toBe(`false REPLACE ${GEAR}?view=stage`);
  });
});
