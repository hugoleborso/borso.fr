import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { Sheet } from './Sheet';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

afterEach(cleanup);

function renderSheet() {
  const onClose = vi.fn();
  render(
    <Sheet title="Ranger le garage" onClose={onClose}>
      <p>Avant dimanche</p>
    </Sheet>,
  );
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Ranger le garage' }) };
}

// @FollowsBlueprint test-component-render
describe('Sheet', () => {
  it('opens as a modal dialog under its title', () => {
    const { dialog } = renderSheet();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(screen.getByRole('heading', { name: 'Ranger le garage' })).toBeTruthy();
  });

  it('closes on its button', async () => {
    const { onClose } = renderSheet();
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on a tap beside it, and not on a tap inside', () => {
    const { onClose, dialog } = renderSheet();
    fireEvent.click(screen.getByText('Avant dimanche'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog.querySelector('[data-sheet-scrim]')!);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on Escape, and stays open until the caller takes it away', () => {
    const { onClose, dialog } = renderSheet();
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    expect(onClose).toHaveBeenCalledOnce();
    expect(cancel.defaultPrevented).toBe(true);
  });

  it('leaves the sheet under it open when Escape closes the one on top', () => {
    const closeUnder = vi.fn();
    const closeTop = vi.fn();
    render(
      <Sheet title="Dessous" onClose={closeUnder}>
        <Sheet title="Dessus" onClose={closeTop}>
          <p>Texte</p>
        </Sheet>
      </Sheet>,
    );
    const top = screen.getByRole('dialog', { name: 'Dessus' });
    top.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(closeTop).toHaveBeenCalledOnce();
    expect(closeUnder).not.toHaveBeenCalled();
  });
});
