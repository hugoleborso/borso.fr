// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import {
  dismissFailureToast,
  dismissToast,
  type MutationToasts,
  readShownToast,
  showToast,
  useMutationToasts,
  useShownToast,
} from './toast.hook';

const CONFIRMATION_MS = 4000;

function ShownToastProbe(): JSX.Element {
  return <output>{useShownToast()?.message ?? 'rien'}</output>;
}

function readProbe(): string | null {
  return screen.getByRole('status').textContent;
}

function renderMutationToasts(): MutationToasts {
  return renderHook(useMutationToasts).result.current;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  dismissToast();
  vi.useRealTimers();
});

// @FollowsBlueprint test-hook-probe
describe('the shown toast', () => {
  it('follows what is shown and dismissed, until its reader leaves', () => {
    const { unmount } = render(<ShownToastProbe />);
    expect(readProbe()).toBe('rien');
    act(() => {
      showToast({ tone: 'neutral', message: 'Tâche cochée' });
    });
    expect(readProbe()).toBe('Tâche cochée');
    act(dismissToast);
    expect(readProbe()).toBe('rien');
    unmount();
    expect(() => {
      showToast({ tone: 'neutral', message: 'Tâche cochée' });
    }).not.toThrow();
  });

  it('stops listening once its reader leaves', () => {
    const removal = vi.spyOn(Set.prototype, 'delete');
    const { unmount } = render(<ShownToastProbe />);
    removal.mockClear();
    unmount();
    const released = removal.mock.calls.filter(([entry]) => typeof entry === 'function');
    removal.mockRestore();
    expect(released).toHaveLength(1);
  });

  it('numbers each toast after the one before', () => {
    showToast({ tone: 'neutral', message: 'Un' });
    const first = readShownToast()?.id ?? 0;
    showToast({ tone: 'neutral', message: 'Deux' });
    expect(readShownToast()?.id).toBe(first + 1);
  });

  it('gives the next confirmation its whole time, whatever the one before had left', () => {
    showToast({ tone: 'neutral', message: 'Un' });
    vi.advanceTimersByTime(CONFIRMATION_MS - 1);
    showToast({ tone: 'neutral', message: 'Deux' });
    vi.advanceTimersByTime(CONFIRMATION_MS - 1);
    expect(readShownToast()?.message).toBe('Deux');
    vi.advanceTimersByTime(1);
    expect(readShownToast()).toBeNull();
  });

  it('leaves no timer behind a dismissed confirmation or a failure', () => {
    showToast({ tone: 'neutral', message: 'Un' });
    dismissToast();
    showToast({ tone: 'danger', message: 'Échec' });
    expect(vi.getTimerCount()).toBe(0);
  });
});

// @FollowsBlueprint test-pure-unit
describe('dismissFailureToast', () => {
  it('takes a failure away', () => {
    showToast({ tone: 'danger', message: 'Échec' });
    dismissFailureToast();
    expect(readShownToast()).toBeNull();
  });

  it('keeps a confirmation, whose undo is still wanted', () => {
    showToast({ tone: 'neutral', message: 'Tâche cochée' });
    dismissFailureToast();
    expect(readShownToast()?.message).toBe('Tâche cochée');
  });

  it('does nothing with no toast shown', () => {
    expect(dismissFailureToast).not.toThrow();
  });
});

// @FollowsBlueprint test-hook-probe
describe('the toasts of a mutation', () => {
  it('confirm in the words of the locale, with no action unless one is given', () => {
    renderMutationToasts().confirm({ tone: 'success', messageKey: 'todo.title' });
    expect(readShownToast()).toStrictEqual({
      id: expect.any(Number),
      tone: 'success',
      message: 'Todo',
    });
  });

  it('confirm with the values and the action given', () => {
    const onAction = vi.fn();
    renderMutationToasts().confirm(
      { tone: 'neutral', messageKey: 'todo.overdue-line', values: { date: '7 déc.' } },
      { labelKey: 'common.edit', onAction },
    );
    expect(readShownToast()).toMatchObject({
      message: 'en retard · 7 déc.',
      action: { label: 'Modifier', onAction },
    });
  });

  it('say the sentence of the action when the network refuses it', () => {
    renderMutationToasts().fail(new TypeError('Failed to fetch'), 'todo.error');
    expect(readShownToast()).toMatchObject({
      tone: 'danger',
      message: 'Échec de l’enregistrement',
    });
  });
});
