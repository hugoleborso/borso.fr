// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { createIsolatedQueryClient, mountWithClient } from '../../lib/queries/queries.test-utils';
import { BottomButtons } from '../atoms/BottomButtons';
import { dismissToast, showToast } from '../../lib/toast.hook';
import { ToastViewport } from './ToastViewport';

function PageWithToasts({ hasButtons }: { readonly hasButtons: boolean }) {
  return (
    <>
      <ToastViewport />
      {hasButtons ? <BottomButtons className="flex">Refuser</BottomButtons> : null}
    </>
  );
}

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

  it('stands above the buttons at the foot of a page, and back at its foot without them', () => {
    const tree = render(<PageWithToasts hasButtons />);
    act(() => {
      showToast({ tone: 'neutral', message: 'Tâche cochée.' });
    });
    const place = tree.container.querySelector('[aria-live]');
    expect(place?.parentElement?.nextElementSibling?.textContent).toBe('Refuser');
    expect(place?.className.split(' ')).toEqual(expect.arrayContaining(['absolute', 'bottom-2']));
    tree.rerender(<PageWithToasts hasButtons={false} />);
    expect(tree.container.querySelector('[aria-live]')?.className).toContain('pinned');
    expect(tree.container.textContent).toContain('Tâche cochée.');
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
