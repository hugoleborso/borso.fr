// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { openAsModalDialog } from './modal-dialog.adapter';

// @FollowsBlueprint test-pure-unit
it('opens the dialog as a modal, and closes it when React lets go, so the focus goes back', () => {
  const dialog = document.createElement('dialog');
  const showModal = vi.fn();
  const close = vi.fn();
  Object.assign(dialog, { showModal, close });
  const release = openAsModalDialog(dialog);
  expect(showModal).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
  release();
  expect(close).toHaveBeenCalledOnce();
});
