// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { revealOpenTab } from './open-tab.adapter';

describe('revealOpenTab', () => {
  it('scrolls the open tab into view by the nearest edge when React attaches it', () => {
    const tabButton = document.createElement('button');
    const scrollIntoView = vi.fn();
    tabButton.scrollIntoView = scrollIntoView;
    revealOpenTab(tabButton);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
  });

  it('does nothing on the detach call React makes with null', () => {
    expect(() => {
      revealOpenTab(null);
    }).not.toThrow();
  });
});
