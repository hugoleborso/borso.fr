// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followWholeScreenHeight } from './whole-screen.adapter';

function showScreen(width: number, height: number): void {
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(height);
}

function resizeTo(width: number, height: number): void {
  showScreen(width, height);
  window.dispatchEvent(new Event('resize'));
}

function focusField(tag: 'input' | 'textarea', type = 'text'): HTMLElement {
  const field = document.createElement(tag);
  if (field instanceof HTMLInputElement) field.type = type;
  document.body.append(field);
  field.focus();
  return field;
}

describe('followWholeScreenHeight', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('reads the screen the page opens on, then follows it', () => {
    showScreen(360, 664);
    const readHeight = followWholeScreenHeight();
    expect(readHeight()).toBe(664);
    resizeTo(360, 500);
    expect(readHeight()).toBe(500);
  });

  it.each(['input', 'textarea'] as const)(
    'leaves out the keyboard a %s opens, until the screen turns or nobody types',
    (tag) => {
      showScreen(360, 664);
      const readHeight = followWholeScreenHeight();
      const field = focusField(tag);
      resizeTo(360, 374);
      expect(readHeight()).toBe(664);
      field.blur();
      expect(readHeight()).toBe(664);
      field.focus();
      resizeTo(664, 200);
      expect(readHeight()).toBe(200);
      resizeTo(360, 664);
      field.blur();
      resizeTo(360, 374);
      expect(readHeight()).toBe(374);
    },
  );

  it.each(['checkbox', 'radio', 'range'])('takes a focused %s for no keyboard', (type) => {
    showScreen(360, 664);
    const readHeight = followWholeScreenHeight();
    focusField('input', type);
    resizeTo(360, 374);
    expect(readHeight()).toBe(374);
  });
});
