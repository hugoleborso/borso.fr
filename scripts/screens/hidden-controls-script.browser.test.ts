import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HIDDEN_CONTROLS } from './hidden-controls-script';

const BAR = 'position:fixed;left:0;right:0;top:0;height:20px;background:red';
const BUTTON =
  '<button style="position:absolute;left:20px;top:10px;width:120px;height:44px">Save</button>';
const SHEET = 'position:fixed;inset:0;background:white';

const link = (top: number) =>
  `<a href="#" style="position:absolute;left:20px;top:${String(top)}px;padding:12px 0">Next</a><div style="${BAR}"></div>`;

const opened: { browser?: Browser; page?: Page } = {};

async function read(html: string): Promise<unknown> {
  const { page } = opened;
  if (page === undefined) throw new Error('no page');
  await page.setContent(`<!doctype html><style>body{margin:0}</style>${html}`);
  return await page.evaluate(HIDDEN_CONTROLS);
}

// @FollowsBlueprint test-artifact-audit
describe('HIDDEN_CONTROLS', () => {
  beforeAll(async () => {
    opened.browser = await chromium.launch();
    opened.page = await opened.browser.newPage({ viewport: { width: 375, height: 553 } });
  });
  afterAll(async () => {
    await opened.browser?.close();
  });

  it.each([
    ['a button under a bar', `${BUTTON}<div style="${BAR}"></div>`],
    [
      'a button of an open sheet under a bar',
      `<section role="dialog" style="${SHEET}">${BUTTON}</section><div style="${BAR}"></div>`,
    ],
    [
      'a fixed button under a bar, on a page that scrolls',
      `<div style="position:fixed;inset:0">${BUTTON}</div><div style="${BAR}"></div><p style="height:900px"></p>`,
    ],
  ])('names %s', async (_case, html) => {
    expect(await read(html)).toBe('"Save" is partly hidden, 10 to 54 px');
  });

  it('names a link whose text is under a bar, and not one whose empty margin is', async () => {
    expect(await read(link(-8))).toContain('"Next" is partly hidden');
    expect(await read(link(10))).toBe('');
  });

  it.each([
    ['a free button', BUTTON],
    [
      'a free link whose long text is shortened, beside another element',
      '<div style="display:flex"><a href="#" style="flex:none;display:block;width:100px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A very long name of a concert</a><p style="margin:0">Next to it</p></div>',
    ],
    [
      'a password under the button that shows it',
      '<div style="position:relative;width:200px"><input aria-label="Password" style="width:200px;height:44px;box-sizing:border-box"><button aria-label="Show" style="position:absolute;right:0;top:0;width:44px;height:44px"></button></div>',
    ],
    [
      'the page behind a sheet that is no dialog element',
      `${BUTTON}<section role="dialog" style="${SHEET}">Sheet</section>`,
    ],
    [
      'the page behind the veil of a sheet',
      `${BUTTON}<div style="${SHEET}"></div><section role="dialog" style="position:fixed;inset:300px 0 0">Sheet</section>`,
    ],
    [
      'a button the page scrolls out from under a bar',
      `${BUTTON}<div style="${BAR}"></div><p style="height:900px"></p>`,
    ],
  ])('says nothing for %s', async (_case, html) => {
    expect(await read(html)).toBe('');
  });
});
