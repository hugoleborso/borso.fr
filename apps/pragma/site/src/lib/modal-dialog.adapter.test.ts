import { describe, expect, it, vi } from 'vitest';
import { focusFirstField, holdFocusOnAttach, openDialogOnAttach } from './modal-dialog.adapter';

interface StubbedDialog {
  readonly dialog: HTMLDialogElement;
  readonly showModal: ReturnType<typeof vi.fn>;
}

function dialogElement(): StubbedDialog {
  const dialog = document.createElement('dialog');
  const showModal = vi.fn();
  dialog.showModal = showModal;
  return { dialog, showModal };
}

describe('openDialogOnAttach', () => {
  it('opens the dialog as a modal when React attaches it', () => {
    const { dialog, showModal } = dialogElement();
    openDialogOnAttach(dialog);
    expect(showModal).toHaveBeenCalledTimes(1);
  });

  it('does nothing on the detach call React makes with null', () => {
    expect(() => {
      openDialogOnAttach(null);
    }).not.toThrow();
  });
});

function sheetWith(bodyMarkup: string): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<button data-sheet-close>Close</button><div data-sheet-body>${bodyMarkup}</div>`;
  dialog.setAttribute('open', '');
  document.body.append(dialog);
  return dialog;
}

describe('focusFirstField', () => {
  it('puts the focus in the first field a person types in, in page order, never on Close', () => {
    const dialog = sheetWith(
      '<input type="checkbox" /><button>Cancel</button><textarea id="note"></textarea><input id="key" />',
    );
    focusFirstField(dialog);
    expect(document.activeElement?.id).toBe('note');
    dialog.remove();
  });

  it('puts the focus on the control the sheet marks, before any earlier field', () => {
    const dialog = sheetWith('<input id="key" /><textarea id="note" data-sheet-focus></textarea>');
    focusFirstField(dialog);
    expect(document.activeElement?.id).toBe('note');
    dialog.remove();
  });

  it('puts the focus on a marked field held above the body, such as a search in the subheader', () => {
    const dialog = sheetWith('<input id="first" />');
    dialog.insertAdjacentHTML('afterbegin', '<input id="search" data-sheet-focus />');
    focusFirstField(dialog);
    expect(document.activeElement?.id).toBe('search');
    dialog.remove();
  });

  it('reaches a textarea or a select when the body holds no input', () => {
    const dialog = sheetWith('<select id="status"><option>a</option></select>');
    focusFirstField(dialog);
    expect(document.activeElement?.id).toBe('status');
    dialog.remove();
  });

  it('puts the focus on Close when the sheet holds no field', () => {
    const dialog = sheetWith('<p>Remove this song?</p><button>Remove</button>');
    focusFirstField(dialog);
    expect(document.activeElement?.hasAttribute('data-sheet-close')).toBe(true);
    dialog.remove();
  });

  it('focuses without scrolling the page, so iOS leaves the visual viewport where it is', () => {
    const dialog = sheetWith('<input id="title" />');
    const field = dialog.querySelector<HTMLInputElement>('#title');
    if (field === null) throw new Error('no field');
    const focus = vi.spyOn(field, 'focus');
    focusFirstField(dialog);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    dialog.remove();
  });

  it('does nothing on the detach call React makes with null', () => {
    expect(() => {
      focusFirstField(null);
    }).not.toThrow();
  });

  it('does nothing in a dialog with neither', () => {
    const dialog = document.createElement('dialog');
    expect(() => {
      focusFirstField(dialog);
    }).not.toThrow();
  });
});

function heldSheet(): { sheet: HTMLElement; save: HTMLButtonElement; field: HTMLInputElement } {
  const sheet = sheetWith('<input id="title" /><button id="save">Save</button>');
  sheet.tabIndex = -1;
  const save = sheet.querySelector<HTMLButtonElement>('#save');
  const field = sheet.querySelector<HTMLInputElement>('#title');
  if (save === null || field === null) throw new Error('no control');
  holdFocusOnAttach(sheet);
  return { sheet, save, field };
}

describe('holdFocusOnAttach', () => {
  it('starts on the first field, and takes the focus of a button turned off, without scrolling', async () => {
    const { sheet, save, field } = heldSheet();
    expect(document.activeElement).toBe(field);
    const focus = vi.spyOn(sheet, 'focus');
    save.focus();
    save.disabled = true;
    await vi.waitFor(() => expect(document.activeElement).toBe(sheet));
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    sheet.remove();
  });

  it('leaves the focus on a field when a button beside it is turned off', async () => {
    const { sheet, save, field } = heldSheet();
    save.disabled = true;
    await Promise.resolve();
    expect(document.activeElement).toBe(field);
    sheet.remove();
  });

  it('does nothing on the detach call React makes with null', () => {
    expect(() => {
      holdFocusOnAttach(null);
    }).not.toThrow();
  });
});
