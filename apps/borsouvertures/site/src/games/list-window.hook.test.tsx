// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useListWindow } from './list-window.hook';

const ROW_COUNT = 100;
const LIST_HEIGHT = 1000;

function buildList() {
  const seen = { top: 0, readCount: 0 };
  const list = document.createElement('ul');
  list.getBoundingClientRect = () => {
    seen.readCount += 1;
    return new DOMRect(0, seen.top, 0, LIST_HEIGHT);
  };
  const scroller = document.createElement('div');
  scroller.append(list);
  document.body.append(scroller);
  return { list, seen, targetByEvent: { scroll: scroller, resize: window } };
}

function ShownWindow({ list }: { list: HTMLElement }) {
  const { start, end } = useListWindow(list, ROW_COUNT);
  return `${String(start)} to ${String(end)}`;
}

// @FollowsBlueprint test-component-render
it.each(['scroll', 'resize'] as const)(
  'draws other rows on a %s, until the list leaves',
  (eventName) => {
    const { list, seen, targetByEvent } = buildList();
    const target = targetByEvent[eventName];
    const { container, unmount } = render(<ShownWindow list={list} />);
    expect(container.textContent).toBe('0 to 32');

    seen.top = -400;
    act(() => {
      target.dispatchEvent(new Event(eventName));
    });
    expect(container.textContent).toBe('32 to 64');

    unmount();
    seen.readCount = 0;
    target.dispatchEvent(new Event(eventName));
    expect(seen.readCount).toBe(0);
  },
);
