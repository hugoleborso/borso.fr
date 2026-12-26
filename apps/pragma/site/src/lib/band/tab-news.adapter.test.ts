import { describe, expect, it, vi } from 'vitest';
import { openTabNews } from './tab-news.adapter';

// @FollowsBlueprint test-pure-unit
describe('openTabNews', () => {
  it('tells the other tabs, never its own, until it closes', async () => {
    const onTold = vi.fn();
    const onOwn = vi.fn();
    const own = openTabNews(onOwn);
    const other = openTabNews(onTold);
    own.tell();
    await vi.waitFor(() => expect(onTold).toHaveBeenCalledTimes(1));
    expect(onOwn).not.toHaveBeenCalled();
    own.close();
    own.tell();
    other.close();
    expect(onTold).toHaveBeenCalledTimes(1);
  });

  it('hears nothing more once it closed', async () => {
    const onClosed = vi.fn();
    const onTold = vi.fn();
    const closed = openTabNews(onClosed);
    const other = openTabNews(onTold);
    const teller = openTabNews(() => undefined);
    closed.close();
    teller.tell();
    await vi.waitFor(() => expect(onTold).toHaveBeenCalledTimes(1));
    teller.tell();
    await vi.waitFor(() => expect(onTold).toHaveBeenCalledTimes(2));
    other.close();
    teller.close();
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('is silent in a browser that cannot reach its other tabs', () => {
    const { BroadcastChannel } = globalThis;
    Reflect.deleteProperty(globalThis, 'BroadcastChannel');
    const onTold = vi.fn();
    const news = openTabNews(onTold);
    news.tell();
    news.close();
    Object.assign(globalThis, { BroadcastChannel });
    expect(onTold).not.toHaveBeenCalled();
  });
});
