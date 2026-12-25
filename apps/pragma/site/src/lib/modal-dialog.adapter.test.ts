// @vitest-environment jsdom
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { focusFirstField, keepFocusInside, openDialogOnAttach } from './modal-dialog.adapter';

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

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function openSheet(): { readonly dialog: HTMLElement; readonly save: HTMLButtonElement } {
  const dialog = sheetWith('<input id="title" /><button id="save">Save</button>');
  dialog.tabIndex = -1;
  const save = dialog.querySelector<HTMLButtonElement>('#save');
  if (save === null) throw new Error('no button');
  onTestFinished(() => dialog.remove());
  return { dialog, save };
}

describe('keepFocusInside', () => {
  it('starts in the first field', () => {
    const { dialog } = openSheet();
    keepFocusInside(dialog);
    expect(document.activeElement?.id).toBe('title');
  });

  it('takes the focus back from a control that is disabled or removed, without scrolling', async () => {
    const { dialog, save } = openSheet();
    keepFocusInside(dialog);
    const focus = vi.spyOn(dialog, 'focus');
    save.focus();
    save.disabled = true;
    await nextTask();
    expect(document.activeElement).toBe(dialog);
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    save.disabled = false;
    save.focus();
    save.remove();
    await nextTask();
    expect(document.activeElement).toBe(dialog);
  });

  it('leaves the focus where it is when another control is disabled', async () => {
    const { dialog, save } = openSheet();
    keepFocusInside(dialog);
    save.disabled = true;
    await nextTask();
    expect(document.activeElement?.id).toBe('title');
  });

  it('stops once the sheet is gone, and does nothing on the detach call React makes', async () => {
    const { dialog, save } = openSheet();
    const stop = keepFocusInside(dialog);
    save.focus();
    const focus = vi.spyOn(dialog, 'focus');
    stop?.();
    save.disabled = true;
    await nextTask();
    expect(focus).not.toHaveBeenCalled();
    expect(keepFocusInside(null)).toBeUndefined();
  });

  it('brings a sentence that appears in the sheet on the screen, and nothing else', async () => {
    const shown: unknown[] = [];
    Element.prototype.scrollIntoView = function noteScroll(options): void {
      shown.push([this.textContent, options]);
    };
    const { dialog } = openSheet();
    keepFocusInside(dialog);
    dialog.append('text', document.createElement('p'));
    await nextTask();
    expect(shown).toEqual([]);
    dialog.insertAdjacentHTML('beforeend', '<p role="alert">Refused</p><p>Beside</p>');
    await nextTask();
    dialog.insertAdjacentHTML('beforeend', '<div><p role="alert">Deeper</p></div>');
    await nextTask();
    expect(shown).toEqual([
      ['Refused', { block: 'nearest' }],
      ['Deeper', { block: 'nearest' }],
    ]);
  });

  it('takes the focus back from a field locked while its row is created', async () => {
    const { dialog } = openSheet();
    keepFocusInside(dialog);
    dialog.querySelector('[data-sheet-body]')?.setAttribute('inert', '');
    await nextTask();
    expect(document.activeElement).toBe(dialog);
  });

  it('takes the focus back when the document says nothing holds it', async () => {
    const { dialog } = openSheet();
    keepFocusInside(dialog);
    const nothing = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(null);
    onTestFinished(() => nothing.mockRestore());
    const focus = vi.spyOn(dialog, 'focus');
    dialog.append('text');
    await nextTask();
    expect(focus).toHaveBeenCalledOnce();
  });
});
