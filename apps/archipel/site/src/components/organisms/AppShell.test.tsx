// @vitest-environment jsdom
import { navigateTo } from '@site/lib/navigation.store';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { AppShell } from './AppShell';

const VISITED = [
  { name: 'settings' },
  { name: 'groups' },
  { name: 'game', code: 'KX7PQ' },
  { name: 'history' },
  { name: 'home' },
] as const;

const getContext = vi.fn().mockReturnValue(null);

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

afterEach(() => {
  cleanup();
  getContext.mockClear();
});

// @FollowsBlueprint test-component-render
it('keeps one sea, the same canvas, through five changes of screen', () => {
  render(<AppShell renderScreen={(shown) => <p>{shown.name}</p>} surfaceOf={() => 'paper'} />);
  const sea = document.querySelector('canvas');
  expect(sea?.getAttribute('aria-hidden')).toBe('true');
  for (const visited of VISITED) {
    act(() => navigateTo(visited));
    expect(screen.getByRole('main').textContent).toBe(visited.name);
    expect([...document.querySelectorAll('canvas')]).toEqual([sea]);
  }
  expect(getContext).toHaveBeenCalledOnce();
});
