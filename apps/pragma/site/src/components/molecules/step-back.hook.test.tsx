// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackLink } from './BackLink';
import { NotFoundNotice } from './NotFoundNotice';
import { useReturnTo } from './step-back.hook';

const ORIGIN = 'https://pragma.borso.fr';
const SETLIST = '/setlists/7';
const SCENE = '/setlists/7/scene';

function Scene(): JSX.Element {
  const returnTo = useReturnTo();
  return (
    <button type="button" onClick={() => returnTo(SETLIST)}>
      Leave
    </button>
  );
}

function Elsewhere(): JSX.Element {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <p>{`${location.pathname}${location.search}`}</p>
      <button type="button" onClick={() => void navigate(-1)}>
        Browser back
      </button>
    </>
  );
}

function openSceneAfter(earlierPaths: readonly string[], scene: JSX.Element): void {
  const paths = [...earlierPaths, SCENE];
  vi.stubGlobal('navigation', {
    currentEntry: { index: earlierPaths.length },
    entries: () => paths.map((path) => ({ url: `${ORIGIN}${path}` })),
  });
  render(
    <MemoryRouter initialEntries={paths} initialIndex={earlierPaths.length}>
      <Routes>
        <Route path={SCENE} element={scene} />
        <Route path="*" element={<Elsewhere />} />
      </Routes>
    </MemoryRouter>,
  );
}

// @FollowsBlueprint test-component-render
describe('useReturnTo', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('returns to the parent as it was left, and the browser back then goes to what came before it', () => {
    openSceneAfter(['/setlists', `${SETLIST}?tab=songs`], <Scene />);

    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(screen.getByText(`${SETLIST}?tab=songs`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }));
    expect(screen.getByText('/setlists')).toBeTruthy();
  });

  it('puts the parent in place of a page opened from elsewhere, so the browser back never reopens it', () => {
    openSceneAfter(['/home'], <Scene />);

    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(screen.getByText(SETLIST)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }));
    expect(screen.getByText('/home')).toBeTruthy();
  });

  it('takes the notice of a missing page out of the history when it sends back to the parent', () => {
    openSceneAfter(
      ['/home'],
      <NotFoundNotice message="Gone" backTo="/setlists" backLabel="Setlists" />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Setlists' }));
    expect(screen.getByText('/setlists')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }));
    expect(screen.getByText('/home')).toBeTruthy();
  });
});

describe('useStepBackTo', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('steps back to the parent as it was left when the parent is just behind', () => {
    openSceneAfter(
      ['/setlists', `${SETLIST}?tab=songs`],
      <BackLink to={SETLIST} label="Setlist" />,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Setlist' }));
    expect(screen.getByText(`${SETLIST}?tab=songs`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }));
    expect(screen.getByText('/setlists')).toBeTruthy();
  });
});
