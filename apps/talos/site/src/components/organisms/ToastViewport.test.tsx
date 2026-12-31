// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { createIsolatedQueryClient, mountWithClient } from '../../lib/queries/queries.test-utils';
import { dismissToast, showToast } from '../../lib/toast.hook';
import { ToastViewport } from './ToastViewport';

describe('the toast viewport', () => {
  afterEach(() => {
    act(() => {
      dismissToast();
    });
    vi.useRealTimers();
  });

  it('shows a confirmation and lets it go after four seconds', () => {
    vi.useFakeTimers();
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    act(() => {
      showToast({ tone: 'success', message: 'Tâche ajoutée.' });
    });
    expect(tree.container.querySelector('[role="status"]')?.textContent).toBe('Tâche ajoutée.');
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(tree.container.querySelector('[role="status"]')).toBeNull();
    tree.unmount();
  });

  it('keeps a failure as an alert until the owner closes it', () => {
    vi.useFakeTimers();
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    act(() => {
      showToast({ tone: 'danger', message: 'Le message est parti ? Non.' });
    });
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(tree.container.querySelector('[role="alert"]')?.textContent).toContain('Non.');
    act(() => {
      tree.container.querySelector<HTMLButtonElement>('[aria-label="Fermer"]')?.click();
    });
    expect(tree.container.querySelector('[role="alert"]')).toBeNull();
    tree.unmount();
  });

  it('stands above the quick form of the tasks, by the same inset as the form', () => {
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    const place = tree.container.querySelector('[aria-live]')?.className ?? '';
    const lift = /data-docked-composer.*?bottom-\[calc\((?<rem>[\d.]+)rem\+max\(8px,/u.exec(place);
    const FORM_TOP_REM = 4.5 + 3.625;
    expect(Number(lift?.groups?.rem)).toBeGreaterThan(FORM_TOP_REM);
    tree.unmount();
  });

  it('stands under the way back, away from the buttons at the foot of a page', () => {
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    const place = tree.container.querySelector('[aria-live]')?.className.split(' ') ?? [];
    const forButtons = place.filter((name) => name.includes('data-bottom-buttons'));
    expect(forButtons.map((name) => name.split(']:').at(-1)?.split('-')[0])).toEqual([
      'bottom',
      'top',
    ]);
    expect(forButtons[0]).toContain(':bottom-auto');
    tree.unmount();
  });

  it('replaces the previous toast with the next one', () => {
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    act(() => {
      showToast({ tone: 'neutral', message: 'Tâche cochée.' });
    });
    act(() => {
      showToast({ tone: 'success', message: 'Proposition acceptée.' });
    });
    const shown = tree.container.querySelectorAll('[role="status"], [role="alert"]');
    expect([...shown].map((toast) => toast.textContent)).toEqual(['Proposition acceptée.']);
    tree.unmount();
  });

  it('runs the undo action once and closes the toast', () => {
    const onAction = vi.fn();
    const tree = mountWithClient(createIsolatedQueryClient(), <ToastViewport />);
    act(() => {
      showToast({
        tone: 'success',
        message: 'Proposition acceptée.',
        action: { label: 'Annuler', onAction },
      });
    });
    const undo = [...tree.container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Annuler',
    );
    act(() => {
      undo?.click();
    });
    expect(onAction).toHaveBeenCalledOnce();
    expect(tree.container.querySelector('[role="status"]')).toBeNull();
    tree.unmount();
  });
});
