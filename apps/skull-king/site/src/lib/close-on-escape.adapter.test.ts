import { describe, expect, it, vi } from 'vitest';
import { closeOnEscape } from './close-on-escape.adapter';

function press(key: string): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key }));
}

describe('closeOnEscape', () => {
  it('closes once Escape is pressed while the node is attached', () => {
    const onClose = vi.fn();
    const detach = closeOnEscape(onClose)(document.createElement('div'));
    press('Escape');
    detach();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores every other key', () => {
    const onClose = vi.fn();
    const detach = closeOnEscape(onClose)(document.createElement('div'));
    press('Enter');
    detach();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stops listening once React detaches the node', () => {
    const onClose = vi.fn();
    closeOnEscape(onClose)(document.createElement('div'))();
    press('Escape');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does nothing on the attach and detach calls React makes with null', () => {
    const onClose = vi.fn();
    const detach = closeOnEscape(onClose)(null);
    press('Escape');
    detach();
    expect(onClose).not.toHaveBeenCalled();
  });
});
