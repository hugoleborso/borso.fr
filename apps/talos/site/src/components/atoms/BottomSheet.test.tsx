// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

function renderSheet() {
  const onClose = vi.fn();
  render(
    <BottomSheet title="lundi 7 décembre" closeLabel="Fermer" onClose={onClose}>
      <p>5,5 h de réunions</p>
    </BottomSheet>,
  );
  return { onClose, dialog: screen.getByRole('dialog', { name: 'lundi 7 décembre' }) };
}

// @FollowsBlueprint test-component-render
describe('BottomSheet', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens as a modal dialog with its content as soon as it is rendered, and closes when unmounted', () => {
    const { dialog } = renderSheet();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(screen.getByText('5,5 h de réunions')).toBeTruthy();
    cleanup();
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('takes the height of its content, or keeps one height whatever it holds', () => {
    const { dialog } = renderSheet();
    expect(dialog.querySelector('.max-h-\\[85dvh\\]')).not.toBeNull();
    expect(dialog.querySelector('.h-\\[85dvh\\]')).toBeNull();
    cleanup();
    render(
      <BottomSheet title="Un correctif" closeLabel="Fermer" height="full" onClose={vi.fn()}>
        <p>Un mot</p>
      </BottomSheet>,
    );
    expect(screen.getByRole('dialog').querySelector('.h-\\[85dvh\\]')).not.toBeNull();
  });

  it('keeps a full sheet tall enough for its actions, and scrolls the dialog on a lower screen', () => {
    render(
      <BottomSheet title="Un correctif" closeLabel="Fermer" height="full" onClose={vi.fn()}>
        <p>Un mot</p>
      </BottomSheet>,
    );
    const dialog = screen.getByRole('dialog');
    const sheet = dialog.querySelector('.h-\\[85dvh\\]');
    expect(sheet?.className).toMatch(/\bmin-h-\[\d+rem\]/u);
    expect(sheet?.classList.contains('absolute')).toBe(false);
    expect(dialog.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('gives way to a message shown above it, whichever height it takes', () => {
    const { dialog } = renderSheet();
    const contentSheet = dialog.querySelector('.max-h-\\[85dvh\\]');
    expect(contentSheet?.classList.contains('min-h-0')).toBe(true);
    expect(contentSheet?.classList.contains('shrink-0')).toBe(false);
    cleanup();
    render(
      <BottomSheet title="Un correctif" closeLabel="Fermer" height="full" onClose={vi.fn()}>
        <p>Un mot</p>
      </BottomSheet>,
    );
    const fullSheet = screen.getByRole('dialog').querySelector('.h-\\[85dvh\\]');
    expect(fullSheet?.classList.contains('shrink-0')).toBe(false);
  });

  it('closes on its close button', async () => {
    const { onClose } = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on a tap of the scrim, and not on a tap inside the sheet', () => {
    const { onClose, dialog } = renderSheet();
    fireEvent.click(screen.getByText('5,5 h de réunions'));
    expect(onClose).not.toHaveBeenCalled();
    const scrim = dialog.querySelector('[data-sheet-scrim]');
    if (scrim === null) throw new Error('no scrim');
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on Escape, keeping the dialog open until the caller unmounts it', () => {
    const { onClose, dialog } = renderSheet();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(onClose).toHaveBeenCalledOnce();
    expect(cancel.defaultPrevented).toBe(true);
  });
});
