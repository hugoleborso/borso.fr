import { beforeAll, describe, expect, it } from 'vitest';
import { openAsModalDialog } from './modal-dialog.adapter';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

// @FollowsBlueprint test-pure-unit
describe('openAsModalDialog', () => {
  it('opens the dialog React attaches, and closes it when React lets go of it', () => {
    const dialog = document.createElement('dialog');
    const release = openAsModalDialog(dialog);
    expect(dialog.open).toBe(true);
    release();
    expect(dialog.open).toBe(false);
  });

  it('does nothing for a missing node', () => {
    expect(() => openAsModalDialog(null)()).not.toThrow();
  });
});
