import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openScreen } from './navigation.core';
import {
  closeInPlace,
  closeMissing,
  navigateTo,
  openInPlace,
  replaceWith,
  useAddressQuery,
  usePlace,
} from './navigation.store';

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

function readOpenedTask(): string | null {
  return new URLSearchParams(window.location.search).get('tache');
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

describe('openInPlace', () => {
  const list = { ...openScreen('tasks'), view: 'au-vote' };

  it('opens a task over its list without moving the list, and closes it like the back button', async () => {
    act(() => {
      replaceWith(list);
      openInPlace({ ...list, taskId: 't1' });
    });
    expect(readOpenedTask()).toBe('t1');
    expect(window.scrollTo).not.toHaveBeenCalled();

    const entriesBefore = window.history.length;
    act(() => {
      closeInPlace(list);
    });
    await vi.waitFor(() => {
      expect(readOpenedTask()).toBeNull();
    });
    expect(readShownPlace()).toBe('tasks au-vote');
    expect(window.history.length).toBe(entriesBefore);
  });

  it('still closes like the back button after its view changed', async () => {
    act(() => {
      replaceWith(list);
      openInPlace({ ...list, taskId: 't1' });
      replaceWith({ ...list, view: 'refus', taskId: 't1' });
      closeInPlace(list);
    });
    await vi.waitFor(() => {
      expect(readShownPlace()).toBe('tasks au-vote');
    });
    expect(readOpenedTask()).toBeNull();
  });

  it('stays in the application when the task was opened by a link', () => {
    act(() => {
      replaceWith({ ...list, taskId: 't1' });
      closeInPlace(list);
    });
    expect(readOpenedTask()).toBeNull();
    expect(readShownPlace()).toBe('tasks au-vote');
  });
});

describe('closeMissing', () => {
  const boards = openScreen('boards');

  it('closes a board and the component open over it, back to the list', async () => {
    act(() => {
      navigateTo(boards);
      openInPlace({ ...boards, boardId: 'gone' });
      openInPlace({ ...boards, boardId: 'gone', componentId: 'c1' });
      closeMissing('boards', ['kept']);
    });
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=tableaux');
    });
    expect(window.history.state).toBeNull();
  });

  it('closes a board opened by a link without leaving the application', async () => {
    act(() => {
      navigateTo({ ...boards, boardId: 'gone' });
      openInPlace({ ...boards, boardId: 'gone', componentId: 'c1' });
      closeMissing('boards', []);
    });
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=tableaux');
    });
  });

  it('puts the list in the place of a board opened over the ranking, which stays below', async () => {
    act(() => {
      navigateTo(openScreen('standings'));
      openInPlace({ ...boards, boardId: 'gone' });
      closeMissing('boards', []);
    });
    expect(window.location.search).toBe('?ecran=tableaux');
    act(() => {
      closeInPlace(openScreen('standings'));
    });
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=classement');
    });
  });

  it('forgets the list it was given once everything is closed', async () => {
    act(() => {
      replaceWith({ ...boards, boardId: 'gone' });
      closeMissing('boards', []);
      openInPlace({ ...boards, boardId: 'created since' });
      openInPlace({ ...boards, boardId: 'created since', componentId: 'c1' });
      window.history.back();
    });
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=tableaux&tableau=created+since');
    });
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
