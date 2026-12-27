import type { BrowserContext, Page } from 'playwright';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MEMBER_ID } from '@site/lib/band/fake-band-server.test-utils';
import { buildEarlierChange } from '@site/lib/band/earlier-outbox.test-utils';
import { type BandSite, startBandSite } from './band-phone.test-utils';

const PATIENCE = { timeout: 20_000, interval: 100 } as const;
const COPY_REACHES_THE_DISK_MS = 1_500;

function listTitles(tab: Page): Promise<string[]> {
  return tab.evaluate(() => bandPage.listTitles().toSorted());
}

async function countEarlier(tab: Page): Promise<number> {
  return await tab.evaluate(async () => await bandPage.countInEarlierOutbox());
}

function countWaiting(tab: Page): Promise<number> {
  return tab.evaluate(async () => await bandPage.countWaiting());
}

function countKeptServerErrors(tab: Page): Promise<number> {
  return tab.evaluate(async () => await bandPage.countKeptServerErrors());
}

function returnOnline(tab: Page): Promise<void> {
  return tab.evaluate(() => bandPage.returnOnline());
}

// @FollowsBlueprint test-component-render
describe('the band on a phone that closes', () => {
  let site: BandSite;
  let browser: BrowserContext;

  beforeEach(async () => {
    site = await startBandSite();
    browser = await site.openBrowser();
  });

  afterEach(async () => {
    await browser.close();
    await site.close();
  });

  async function openWithEveryRow(): Promise<Page> {
    const tab = await site.openTab(browser);
    await vi.waitFor(async () => expect(await listTitles(tab)).toHaveLength(2), PATIENCE);
    await tab.waitForTimeout(COPY_REACHES_THE_DISK_MS);
    return tab;
  }

  async function restart(): Promise<Page> {
    await browser.close();
    browser = await site.openBrowser();
    return await site.openTab(browser);
  }

  it('shows the rows and the waiting changes with no network, then sends each once, in order', async () => {
    let tab = await openWithEveryRow();
    site.server.isCut = true;
    await tab.evaluate(() => {
      bandPage.edit('song-1', { title: 'One' });
      bandPage.edit('song-1', { title: 'Two' });
      bandPage.edit('song-2', { title: 'Three' });
    });
    await vi.waitFor(async () => expect(await countWaiting(tab)).toBe(3), PATIENCE);
    tab = await restart();
    expect(await listTitles(tab)).toEqual(['Three', 'Two']);
    expect(await countWaiting(tab)).toBe(3);

    site.server.songs = site.server.songs.map((song) => ({
      ...song,
      notes: 'from another member',
    }));
    site.server.isCut = false;
    await returnOnline(tab);
    await vi.waitFor(async () => expect(await countWaiting(tab)).toBe(0), PATIENCE);
    expect(site.server.sent.map(({ id, body }) => [id, body])).toEqual([
      ['song-1', { title: 'One' }],
      ['song-1', { title: 'Two' }],
      ['song-2', { title: 'Three' }],
    ]);
    expect(new Set(site.server.sent.map(({ key }) => key)).size).toBe(3);
    expect(site.server.songs).toEqual([
      { id: 'song-1', title: 'Two', notes: 'from another member' },
      { id: 'song-2', title: 'Three', notes: 'from another member' },
    ]);
    expect(await listTitles(tab)).toEqual(['Three', 'Two']);
  });

  it('sends each change of the earlier outbox once, in order, under its key, after a hand-over the closing app interrupted', async () => {
    let tab = await openWithEveryRow();
    site.server.isCut = true;
    const left = ['One', 'Two', 'Three', 'Four'].map((title, index) =>
      buildEarlierChange({
        key: `earlier-${4 - index}`,
        memberId: MEMBER_ID,
        root: 'songs',
        sequence: index,
        path: `/api/songs/song-${1 + (index % 2)}`,
        body: JSON.stringify({ title }),
        madeAt: Date.now(),
      }),
    );
    const leave = (page: Page) =>
      page.evaluate(async (changes) => {
        await bandPage.leaveInEarlierOutbox(changes);
      }, left);

    await leave(tab);
    tab = await restart();
    expect([await countEarlier(tab), await countWaiting(tab)]).toEqual([0, 4]);
    await leave(tab);
    tab = await restart();
    expect([await countEarlier(tab), await countWaiting(tab)]).toEqual([0, 4]);

    site.server.isCut = false;
    await returnOnline(tab);
    await vi.waitFor(async () => expect(await countWaiting(tab)).toBe(0), PATIENCE);
    expect(site.server.sent.map(({ key, body }) => [key, body])).toEqual([
      ['earlier-4', { title: 'One' }],
      ['earlier-3', { title: 'Two' }],
      ['earlier-2', { title: 'Three' }],
      ['earlier-1', { title: 'Four' }],
    ]);
    await vi.waitFor(
      async () => expect(await listTitles(tab)).toEqual(['Four', 'Three']),
      PATIENCE,
    );
  });

  it('sets a change aside at the eighth answer of 500, counted across a restart, and sends the next one', async () => {
    let tab = await openWithEveryRow();
    site.server.brokenSongs.set('song-1', 500);
    await tab.evaluate(() => {
      bandPage.edit('song-1', { title: 'Broken' });
      bandPage.edit('song-2', { title: 'Behind' });
    });
    await vi.waitFor(() => expect(site.server.sent.length).toBeGreaterThanOrEqual(3), PATIENCE);
    site.server.isCut = true;
    await vi.waitFor(
      async () => expect(await countKeptServerErrors(tab)).toBe(site.server.sent.length),
      PATIENCE,
    );
    tab = await restart();
    site.server.isCut = false;
    await vi.waitFor(async () => {
      await returnOnline(tab);
      expect(await countWaiting(tab)).toBe(0);
    }, PATIENCE);
    expect(site.server.sent.filter(({ id }) => id === 'song-1')).toHaveLength(8);
    expect(site.server.sent.at(-1)).toMatchObject({ id: 'song-2', body: { title: 'Behind' } });
    expect(await tab.evaluate(() => bandPage.listRefused())).toEqual([500]);
    expect(await listTitles(tab)).toEqual(['Behind', 'Creep']);
  });

  it('hands the changes of the tab that leads to the next one when it closes', async () => {
    const first = await openWithEveryRow();
    const second = await site.openTab(browser);
    site.server.isCut = true;
    await first.evaluate(() => {
      bandPage.edit('song-1', { title: 'From the first tab' });
    });
    await vi.waitFor(async () => expect(await countWaiting(second)).toBe(1), PATIENCE);
    await first.close();
    await vi.waitFor(
      async () => expect(await listTitles(second)).toContain('From the first tab'),
      PATIENCE,
    );
    site.server.isCut = false;
    await returnOnline(second);
    await vi.waitFor(async () => expect(await countWaiting(second)).toBe(0), PATIENCE);
    expect(site.server.sent.map(({ body }) => body)).toEqual([{ title: 'From the first tab' }]);
  });
});
