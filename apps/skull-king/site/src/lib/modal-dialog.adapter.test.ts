// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { openAsModalDialog } from './modal-dialog.adapter';

function stubbedDialog(): {
  dialog: HTMLDialogElement;
  showModal: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
} {
  const dialog = document.createElement('dialog');
  const showModal = vi.fn();
  const close = vi.fn();
  dialog.showModal = showModal;
  dialog.close = close;
  return { dialog, showModal, close };
}

describe('openAsModalDialog', () => {
  it('opens the dialog as a modal when React attaches it', () => {
    const { dialog, showModal, close } = stubbedDialog();
    openAsModalDialog(dialog);
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });

  it('closes the dialog when React detaches it, so the browser gives focus back', () => {
    const { dialog, close } = stubbedDialog();
    openAsModalDialog(dialog)();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the calls React makes with null', () => {
    expect(() => {
      openAsModalDialog(null)();
    }).not.toThrow();
  });
});
