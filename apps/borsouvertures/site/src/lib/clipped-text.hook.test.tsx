// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useIsTextClipped } from './clipped-text.hook';

function buildText() {
  const seen = { height: 60, readCount: 0 };
  const text = document.createElement('p');
  Object.defineProperty(text, 'clientHeight', { get: () => 60 });
  Object.defineProperty(text, 'scrollHeight', {
    get: () => {
      seen.readCount += 1;
      return seen.height;
    },
  });
  return { text, seen };
}

function ShownText({ text }: { text: HTMLElement | null }) {
  return String(useIsTextClipped(text));
}

// @FollowsBlueprint test-component-render
it('says a text is clipped once it is higher than its box, until it leaves', () => {
  const { text, seen } = buildText();
  const { container, unmount } = render(<ShownText text={text} />);
  expect(container.textContent).toBe('false');

  seen.height = 61;
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(container.textContent).toBe('true');

  unmount();
  seen.readCount = 0;
  window.dispatchEvent(new Event('resize'));
  expect(seen.readCount).toBe(0);
});

it('says nothing is clipped before the text is drawn', () => {
  expect(render(<ShownText text={null} />).container.textContent).toBe('false');
});
