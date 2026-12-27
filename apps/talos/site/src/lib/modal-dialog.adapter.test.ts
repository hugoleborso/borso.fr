// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';
import {
  markAsDialogInitialFocus,
  openAsModalDialog,
  readTopModalDialog,
  subscribeToModalDialogs,
} from './modal-dialog.adapter';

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
    expect(readTopModalDialog()).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('readTopModalDialog', () => {
  it('is the last dialog opened, then the one under it once that one closes', () => {
    const sheet = document.createElement('dialog');
    const menu = document.createElement('dialog');
    const releaseSheet = openAsModalDialog(sheet);
    const releaseMenu = openAsModalDialog(menu);
    expect(readTopModalDialog()).toBe(menu);
    releaseMenu();
    expect(readTopModalDialog()).toBe(sheet);
    releaseSheet();
    expect(readTopModalDialog()).toBeNull();
  });

  it('tells its subscribers of each opening and closing, until they leave', () => {
    const topDialogs: (HTMLDialogElement | null)[] = [];
    const unsubscribe = subscribeToModalDialogs(() => {
      topDialogs.push(readTopModalDialog());
    });
    const dialog = document.createElement('dialog');
    openAsModalDialog(dialog)();
    expect(topDialogs).toStrictEqual([dialog, null]);
    unsubscribe();
    openAsModalDialog(dialog)();
    expect(topDialogs).toHaveLength(2);
  });
});

// @FollowsBlueprint test-pure-unit
describe('markAsDialogInitialFocus', () => {
  it('marks the element the modal dialog focuses when it opens', () => {
    const link = document.createElement('a');
    markAsDialogInitialFocus(link);
    expect(link.getAttribute('autofocus')).toBe('');
  });

  it('does nothing for a missing node', () => {
    expect(() => {
      markAsDialogInitialFocus(null);
    }).not.toThrow();
  });
});
