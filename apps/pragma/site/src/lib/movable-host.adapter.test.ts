// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createMovableHost, type MovableHost } from './movable-host.adapter';

function buildSlot(): HTMLElement {
  const slot = document.createElement('div');
  document.body.append(slot);
  return slot;
}

function buildHostWithButton(): { readonly host: MovableHost; readonly button: HTMLElement } {
  const host = createMovableHost();
  const button = document.createElement('button');
  button.dataset.sheetFocus = '';
  host.element.append(button);
  return { host, button };
}

describe('createMovableHost', () => {
  afterEach(() => document.body.replaceChildren());

  it('moves the same element from one slot to the next, without a box of its own', () => {
    const { host, button } = buildHostWithButton();
    const page = buildSlot();
    const fullScreen = buildSlot();
    host.settleIn(page);
    expect(page.firstElementChild).toBe(host.element);
    host.settleIn(fullScreen);
    expect(page.childElementCount).toBe(0);
    expect(fullScreen.firstElementChild).toBe(host.element);
    expect(host.element.contains(button)).toBe(true);
    expect(host.element.className).toBe('contents');
  });

  it('stays in its slot on the detach call React makes with null', () => {
    const { host } = buildHostWithButton();
    const page = buildSlot();
    host.settleIn(page);
    host.settleIn(null);
    expect(host.element.parentElement).toBe(page);
  });

  it('takes the focus when it moves, never when the page opens', () => {
    const { host, button } = buildHostWithButton();
    const page = buildSlot();
    host.settleIn(page);
    host.settleIn(page);
    expect(document.activeElement).toBe(document.body);
    host.settleIn(buildSlot());
    expect(document.activeElement).toBe(button);
  });
});
