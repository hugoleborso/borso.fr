// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { isStillShown, readShownScreen } from './shown-screen.adapter';

function openSheet(): HTMLElement {
  const sheet = document.createElement('div');
  sheet.dataset.sheet = 'true';
  document.body.append(sheet);
  return sheet;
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
});
