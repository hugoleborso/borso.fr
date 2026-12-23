import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openScreen } from './navigation.core';
import { navigateTo, replaceWith, useAddressQuery, usePlace } from './navigation.store';

function PlaceProbe() {
  const place = usePlace();
  const query = useAddressQuery();
  return (
    <>
      <output>{[place.screen, place.view].join(' ')}</output>
      <code>{query}</code>
    </>
  );
}

function readShownPlace(): string | null {
  return screen.getByRole('status').textContent;
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  render(<PlaceProbe />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-hook-probe
describe('usePlace', () => {
  it('leaves the address it was opened on untouched', () => {
    expect(window.location.search).toBe('');
    expect(readShownPlace()).toBe('standings ');
  });

  it('adds one history entry per screen, and none for the screen already open', () => {
    const entriesBefore = window.history.length;
    act(() => {
      navigateTo(openScreen('feed'));
      navigateTo(openScreen('feed'));
    });
    expect(readShownPlace()).toBe('feed ');
    expect(window.history.length).toBe(entriesBefore + 1);
  });

  it('changes the view of a screen without adding an entry', () => {
    const entriesBefore = window.history.length;
    act(() => {
      replaceWith({ ...openScreen('tasks'), view: 'au-vote' });
    });
    expect(readShownPlace()).toBe('tasks au-vote');
    expect(window.history.length).toBe(entriesBefore);
  });

  it('follows the back button of the phone', () => {
    act(() => {
      window.history.replaceState(null, '', '/?ecran=moi');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(readShownPlace()).toBe('me ');
  });
});

describe('useAddressQuery', () => {
  it('hands over the query as it was written', () => {
    act(() => {
      window.history.replaceState(null, '', '/?client_id=c%201&sig=a%2Bb');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByRole('code').textContent).toBe('?client_id=c%201&sig=a%2Bb');
  });
});
