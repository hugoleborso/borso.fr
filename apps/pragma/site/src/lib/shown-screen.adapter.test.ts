// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isStillShown, lockForm, readShownScreen } from './shown-screen.adapter';

function openSheet(): HTMLElement {
  const sheet = document.createElement('div');
  sheet.dataset.sheet = 'true';
  document.body.append(sheet);
  return sheet;
}

function typeIn(element: Element): void {
  element.dispatchEvent(new Event('input', { bubbles: true }));
}

// @FollowsBlueprint test-pure-unit
describe('the screen that asked for a change', () => {
  afterEach(() => {
    document.body.replaceChildren();
    history.replaceState(null, '', '/');
  });

  it('is shown until the member goes to another page', () => {
    history.replaceState(null, '', '/tasks');
    const screen = readShownScreen('sheet');
    history.replaceState(null, '', '/tasks?tab=all');
    expect(isStillShown(screen)).toBe(true);
    history.replaceState(null, '', '/bars');
    expect(isStillShown(screen)).toBe(false);
  });

  it('is the top sheet, gone once closed even when another one opened', () => {
    openSheet();
    const asking = openSheet();
    const screen = readShownScreen('sheet');
    expect(isStillShown(screen)).toBe(true);
    asking.remove();
    expect(isStillShown(screen)).toBe(false);
    openSheet();
    expect(isStillShown(screen)).toBe(false);
  });

  it('is gone once its only sheet is closed, and stays under a sheet opened over it', () => {
    const asking = openSheet();
    const screen = readShownScreen('sheet');
    openSheet().remove();
    openSheet();
    expect(isStillShown(screen)).toBe(true);
    document.body.replaceChildren();
    expect(asking.isConnected).toBe(false);
    expect(isStillShown(screen)).toBe(false);
  });

  it('is the page when the sheet closes itself first, until another sheet covers it', () => {
    const asking = openSheet();
    const screen = readShownScreen('page');
    expect(isStillShown(screen)).toBe(true);
    asking.remove();
    expect(isStillShown(screen)).toBe(true);
    openSheet();
    expect(isStillShown(screen)).toBe(false);
  });

  it('is the page when no sheet is open', () => {
    const screen = readShownScreen('sheet');
    expect(isStillShown(screen)).toBe(true);
    openSheet();
    expect(isStillShown(screen)).toBe(false);
  });

  it('stops listening to the page at the first letter typed', () => {
    const listen = vi.spyOn(document, 'addEventListener');
    readShownScreen('sheet');
    expect(listen).toHaveBeenCalledExactlyOnceWith('input', expect.any(Function), { once: true });
    listen.mockRestore();
  });

  it('is left alone once the member types in the asking sheet, or in the page without one', () => {
    const page = readShownScreen('sheet');
    typeIn(document.body);
    expect(isStillShown(page)).toBe(false);
    const asking = openSheet();
    const [screen, pageUnderIt] = [readShownScreen('sheet'), readShownScreen('page')];
    typeIn(document.body);
    expect(isStillShown(screen)).toBe(true);
    typeIn(asking);
    expect(isStillShown(screen)).toBe(false);
    expect(isStillShown(pageUnderIt)).toBe(true);
  });

  it('locks the fields of the top sheet, or of the page, until told otherwise', () => {
    document.body.innerHTML = '<main></main>';
    const unlockPage = lockForm();
    expect(document.querySelector('main')?.hasAttribute('inert')).toBe(true);
    unlockPage();
    expect(document.querySelector('[inert]')).toBeNull();
    openSheet().innerHTML = '<div data-sheet-body></div><footer></footer>';
    const unlockSheet = lockForm();
    expect(document.querySelectorAll('[inert]')).toHaveLength(1);
    expect(document.querySelector('[data-sheet-body]')?.hasAttribute('inert')).toBe(true);
    unlockSheet();
    expect(document.querySelector('[inert]')).toBeNull();
  });

  it('locks nothing when there is no form', () => {
    expect(() => lockForm()()).not.toThrow();
  });
});
