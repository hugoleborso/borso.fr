// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { openAsModalDialog } from './modal-dialog.adapter';

describe('openAsModalDialog', () => {
  it('opens the dialog React attaches as a modal, and closes it on the way out', () => {
    const dialog = document.createElement('dialog');
    const showModal = vi.fn();
    const close = vi.fn();
    dialog.showModal = showModal;
    dialog.close = close;
    const detach = openAsModalDialog(dialog);
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    detach();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does nothing when React hands over no node', () => {
    expect(() => {
      openAsModalDialog(null)();
    }).not.toThrow();
  });
});
