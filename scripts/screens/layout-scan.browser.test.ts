import { readFileSync } from 'node:fs';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchChromium } from '../browser/chromium.setup';
import type { LayoutDefect } from './layout-scan';
import { LAYOUT_SCAN } from './layout-scan-script';

const PHONE = { width: 375, height: 553 };
const BAR = 'position:fixed;left:0;right:0;bottom:0;height:60px;background:white';
const rows = (count: number, height: number): string =>
  Array.from(
    { length: count },
    (_, index) => `<li style="height:${String(height)}px">Row ${String(index)}</li>`,
  ).join('');

const NEWSREADER_FILE =
  'apps/pragma/node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2';
const NEWSREADER = `<style>@font-face{font-family:Newsreader;src:url(data:font/woff2;base64,${readFileSync(NEWSREADER_FILE, 'base64')})}</style>`;

const opened: { browser?: Browser; page?: Page } = {};

async function scan(html: string, shouldFit = true): Promise<readonly LayoutDefect[]> {
  const { page } = opened;
  if (page === undefined) throw new Error('no page');
  await page.setContent(
    `<!doctype html><style>*{margin:0;padding:0;box-sizing:border-box;font:16px/20px sans-serif}</style>${html}`,
  );
  await page.evaluate('document.fonts.ready.then(() => null)');
  return await page.evaluate(`${LAYOUT_SCAN}(${String(shouldFit)})`);
}

// @FollowsBlueprint test-artifact-audit
describe('scanLayout', () => {
  beforeAll(async () => {
    opened.browser = await launchChromium();
    opened.page = await opened.browser.newPage({ viewport: PHONE });
  });
  afterAll(async () => {
    await opened.browser?.close();
  });

  it.each([
    [
      'cut',
      'a second line under its frame',
      '<p style="height:30px;overflow:hidden;width:100px">two long lines of words</p>',
    ],
    [
      'cut',
      'a word wider than its frame',
      '<p style="width:60px;overflow:hidden">Anticonstitutionnellement</p>',
    ],
    [
      'cut',
      'an accent over the top of the window',
      '<h1 style="font-size:40px;line-height:20px;margin-top:-8px">À venir</h1>',
    ],
    [
      'cut',
      'a button half out of its frame',
      '<div style="height:40px;overflow:hidden"><button style="margin-top:20px;height:44px">Go</button></div>',
    ],
    [
      'cut',
      'a text under the fold of a locked page',
      '<style>html,body{height:100%;overflow:hidden}</style><p style="margin-top:560px">Below</p>',
    ],
    [
      'covered',
      'the last row under a fixed bar with no room left for it',
      `<ul>${rows(20, 50)}</ul><div style="${BAR}">Bar</div>`,
    ],
    [
      'covered',
      'a button of an open sheet under a bar',
      `<section role="dialog" style="position:fixed;inset:0;background:white"><button style="position:absolute;bottom:0;height:44px">Go</button></section><div style="${BAR}">Bar</div>`,
    ],
    [
      'covered',
      'a fixed button under a bar, on a page that scrolls',
      `<button style="position:fixed;bottom:0;height:44px">Go</button><div style="${BAR}">Bar</div><p style="height:900px">Text</p>`,
    ],
    [
      'covered',
      'a button whose top alone is under a bar',
      '<button style="position:absolute;left:20px;top:10px;width:120px;height:44px">Save</button><div style="position:fixed;inset:0 0 auto;height:20px;background:red"></div>',
    ],
    [
      'covered',
      'a button under a banner',
      '<button style="position:absolute;top:0">Go</button><div style="position:fixed;inset:0 0 auto;height:40px;background:red">Banner</div>',
    ],
    [
      'cut',
      'a button pushed whole out of its row',
      '<div style="display:flex;width:200px;overflow:hidden"><p style="flex:none;width:200px">A name</p><button style="flex:none">Delete</button></div>',
    ],
    [
      'cut',
      'the accent of a title one pixel above the screen',
      '<div style="position:fixed;inset:0"><h1 style="margin-top:-4.5px">À venir</h1></div>',
    ],
    [
      'cut',
      'the end of the rows of a list that scrolls down',
      `<ul style="height:100px;width:200px;overflow-y:auto"><li style="white-space:nowrap">A row far too long for its narrow list</li>${rows(9, 50)}</ul>`,
    ],
    [
      'covered',
      'a text under a bar that lets a tap through',
      '<p>Text</p><div style="position:fixed;inset:0 0 auto;height:40px;background:red;pointer-events:none"></div>',
    ],
    [
      'covered',
      'a button that takes no tap under a banner',
      '<button style="position:absolute;top:0;pointer-events:none">Go</button><div style="position:fixed;inset:0 0 auto;height:40px;background:red">Banner</div>',
    ],
    [
      'covered',
      'a text over its own copy',
      '<div style="position:relative"><p style="position:absolute;margin:0">Total 12</p><p style="position:absolute;margin:0;top:5px">Total 12</p></div>',
    ],
    [
      'cut',
      'a cropped picture its frame cuts',
      '<div style="width:100px;height:100px;overflow:hidden"><svg width="200" height="100"><g role="button" aria-label="Tile"><svg x="80" y="10" width="60" height="40" viewBox="400 0 60 40"><rect width="900" height="300" fill="green"></rect></svg></g></svg></div>',
    ],
    [
      'cut',
      'a cropped use its frame cuts',
      '<div style="width:100px;height:100px;overflow:hidden"><svg width="200" height="100"><g role="button" aria-label="Tile"><svg x="80" y="10" width="60" height="40"><defs><rect id="r" width="60" height="40"></rect></defs><use href="#r"></use></svg></g></svg></div>',
    ],
    [
      'cut',
      'a cropped line its frame cuts',
      '<div style="width:100px;height:100px;overflow:hidden"><svg width="200" height="100"><g role="button" aria-label="Tile"><svg x="80" y="10" width="60" height="40"><line x2="60" y2="40" stroke="green"></line></svg></g></svg></div>',
    ],
    [
      'cut',
      'a cropped polyline its frame cuts',
      '<div style="width:100px;height:100px;overflow:hidden"><svg width="200" height="100"><g role="button" aria-label="Tile"><svg x="80" y="10" width="60" height="40"><polyline points="0,0 60,40" stroke="green"></polyline></svg></g></svg></div>',
    ],
    [
      'covered',
      'a title over another text',
      '<p>Setlists</p><h1 style="position:absolute;top:0;left:0">Friday</h1>',
    ],
    [
      'no whole row',
      'a list lower than its rows',
      `<ul style="height:40px;overflow-y:auto">${rows(5, 60)}</ul>`,
    ],
    [
      'no whole row',
      'a list pushed under the fold',
      `<div style="height:530px"></div><ul>${rows(5, 60)}</ul>`,
    ],
    [
      'squeezed field',
      'a hint wider than its field, in letters larger than the text',
      '<style>input::placeholder{font-size:24px}</style><input aria-label="Name" placeholder="First name" style="box-sizing:border-box;width:110px;font-size:16px;padding:0 5px">',
    ],
    [
      'cut',
      'an accent its own font draws too high, on a page that lines its figures up',
      `${NEWSREADER}<div style="position:fixed;inset:0"><h1 style="margin-top:6px;font:96px Newsreader;font-variant-numeric:tabular-nums">À</h1></div>`,
    ],
    [
      'squeezed field',
      'a number cut by the arrows of its field',
      '<input aria-label="Name" type="number" value="12345" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:60px">',
    ],
    [
      'squeezed field',
      'a hint cut by the cross of its search field',
      '<input aria-label="Name" type="search" placeholder="First name" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:90px">',
    ],
    [
      'squeezed field',
      'a choice cut by its arrow',
      '<select aria-label="Name" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:90px"><option>First names</option></select>',
    ],
    [
      'squeezed field',
      'a field too narrow to type in',
      '<input aria-label="Name" style="width:30px">',
    ],
    [
      'squeezed field',
      'a field lower than its text',
      '<input aria-label="Name" style="height:10px">',
    ],
    [
      'squeezed field',
      'a number wider than its field',
      '<input type="number" value="12345678" style="width:40px">',
    ],
    [
      'off the side',
      'a text past the side',
      '<p style="white-space:nowrap;margin-left:300px">A long name here</p>',
    ],
    [
      'wider than its box',
      'an inline block past the box that holds it',
      '<div style="width:60px"><span style="display:inline-block">Anticonstitutionnellement</span></div>',
    ],
    [
      'wider than its box',
      'a word under two rows',
      '<div style="width:60px;display:flex"><div style="display:flex"><p>Anticonstitutionnellement</p></div></div>',
    ],
    [
      'wider than its box',
      'a figure of a fixed size in a column of a third, with no neighbour touched',
      '<dl style="display:grid;grid-template-columns:repeat(3,1fr);width:240px"><div style="min-width:0"><b style="font-size:40px">10/10</b></div></dl>',
    ],
    [
      'wider than its box',
      'a date past its box in a list that scrolls down',
      '<ul style="height:100px;overflow-y:auto"><li style="display:flex;height:60px"><span style="width:20px;flex:none;white-space:nowrap">mer. 23</span></li><li style="height:60px">Two</li></ul>',
    ],
    [
      'wider than its box',
      'a centred score whose own box grew past its tile',
      '<div style="display:flex;flex-direction:column;align-items:center;width:60px;margin:0 90px"><b style="font-size:40px">4740</b></div>',
    ],
    [
      'off the side',
      'a button past the side',
      '<button style="margin-left:360px;width:60px">Go</button>',
    ],
  ])('names %s for %s', async (kind, _case, html) => {
    expect((await scan(html)).map((defect) => defect.kind)).toContain(kind);
  });

  it.each([
    [
      'a list that scrolls out from under a fixed bar',
      `<ul style="padding-bottom:60px">${rows(20, 50)}</ul><div style="${BAR}">Bar</div>`,
    ],
    [
      'the rows a scrolled list hides',
      `<ul style="height:200px;overflow-y:auto">${rows(20, 50)}</ul>`,
    ],
    [
      'a word slid out of the row that held it',
      '<div style="display:flex;width:60px"><p style="translate:90px;width:50px">Word</p></div>',
    ],
    [
      'a message hung from an anchor of no width',
      '<div style="display:flex"><span style="display:block;width:0"><p style="width:200px">It did not work</p></span></div>',
    ],
    [
      'a text shortened with an ellipsis',
      '<p style="width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Anticonstitutionnellement</p>',
    ],
    [
      'a text clamped to its lines',
      '<p style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;width:90px">a long text on many lines of words</p>',
    ],
    [
      'the first lines of a text a tap opens whole',
      '<div style="height:30px;overflow:hidden"><p style="width:100px">two long lines of words</p><button data-opens-text aria-label="Read all"></button></div>',
    ],
    [
      'the lines a clamp hides behind the next text',
      '<p style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;width:90px">a long text on many lines of words</p><p style="background:white">Next<br>words</p>',
    ],
    [
      'a text only a screen reader gets',
      '<p style="position:absolute;width:1px;height:1px;overflow:hidden">Skip to the list</p>',
    ],
    [
      'a list scrolled sideways',
      `<div style="overflow-x:auto"><ul style="display:flex;width:900px">${rows(9, 40)}</ul></div>`,
    ],
    [
      'a time axis whose rows go on to the side',
      `<div data-scrolls-sideways style="height:100px;width:200px;overflow:auto"><ul><li style="white-space:nowrap">A row far too long for its narrow list</li>${rows(9, 50)}</ul></div>`,
    ],
    [
      'a control drawn from a cropped sheet of pictures',
      '<div style="width:100px;height:100px;overflow:hidden"><svg width="100" height="100"><g role="button" aria-label="Tile"><svg x="10" y="10" width="40" height="40" viewBox="400 0 40 40"><rect width="900" height="300" fill="green"></rect></svg></g></svg></div>',
    ],
    [
      'a control of a cropped picture beside a shape that is not displayed',
      '<div style="position:absolute;left:200px;top:200px;width:60px;height:40px;overflow:hidden"><svg width="60" height="40" style="display:block"><g role="button" aria-label="Tile"><line style="display:none" x2="9"></line><svg width="60" height="40"><rect width="60" height="40" fill="green"></rect></svg></g></svg></div>',
    ],
    [
      'a control of a cropped picture beside a group that is not displayed',
      '<div style="position:absolute;left:200px;top:200px;width:60px;height:40px;overflow:hidden"><svg width="60" height="40" style="display:block"><g role="button" aria-label="Tile"><g style="display:none"><line x2="9"></line></g><svg width="60" height="40"><rect width="60" height="40" fill="green"></rect></svg></g></svg></div>',
    ],
    [
      'a hint that just fits between wide margins',
      '<input aria-label="Name" placeholder="First name" style="box-sizing:border-box;width:150px;font:16px serif;padding:4px 30px">',
    ],
    [
      'a number, a hint and a choice whole beside what the browser draws',
      '<input aria-label="A" type="number" value="12345" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:75px"><input aria-label="B" type="search" placeholder="First name" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:110px"><select aria-label="C" style="font:16px serif;padding:0 5px;box-sizing:border-box;width:110px"><option>First names</option></select>',
    ],
    [
      'a choice of an open list, which draws no arrow',
      '<select aria-label="Name" size="3" style="font:16px serif;width:90px"><option selected>First names</option></select>',
    ],
    [
      'the page behind an open sheet',
      '<button>Go</button><div role="dialog" style="position:fixed;inset:0;background:white">Sheet</div>',
    ],
    [
      'a menu over the page',
      '<button>Go</button><div role="menu" style="position:absolute;top:0;background:white">Rename</div>',
    ],
    [
      'a drawer its button opened',
      '<button style="margin-top:300px" aria-expanded="true" aria-controls="drawer">Close</button><aside id="drawer" style="position:fixed;inset:0 0 auto;height:200px;background:white">Settings</aside><h2 style="position:absolute;top:90px">Composition</h2>',
    ],
    [
      'a layer the design floats over the board',
      '<div style="position:relative"><p>12</p><div data-floats-over style="position:absolute;inset:0"><p style="background:white">Offer</p></div></div>',
    ],
    [
      'a tilted text over a tilted band',
      '<div style="position:relative;height:300px"><span style="position:absolute;left:0;right:0;top:80px;height:120px;background:#b43;transform:rotate(-4deg)"></span><p style="position:absolute;left:60px;top:80px;font-size:40px;line-height:1;color:#fff;transform:rotate(-12deg)">DARONS DAR</p></div>',
    ],
    [
      'a control that fills its tile under the drawing',
      '<div style="position:relative;width:200px;height:100px"><button aria-label="Enlarge" style="position:absolute;inset:0"></button><div style="position:relative;height:100px;background:white"><p>Who works?</p></div></div>',
    ],
    [
      'a figure sized by its column',
      '<dl style="margin-top:20px;display:grid;grid-template-columns:repeat(3,1fr);width:240px"><div style="min-width:0;container-type:inline-size"><b style="font-size:min(40px,33cqi)">10/10</b></div></dl>',
    ],
    [
      'the veil of a sheet under its panel',
      '<dialog open style="position:fixed;inset:0;width:100%;height:100%;margin:0;padding:0;border:0"><button aria-label="Close" style="position:fixed;inset:0;width:100%;height:100%"></button><div style="position:relative;margin-top:100px;height:400px;background:white">Panel</div></dialog>',
    ],
    [
      'the lines a preview hides with a clip path',
      '<div style="position:fixed;inset:0"><p style="margin:0;width:28px;font-size:8px;height:900px;clip-path:inset(0 0 860px)">a long text of many short words that goes on and on and on and on until it is far below the end of the screen and then on again and on</p><button data-opens-text aria-label="Read all" style="position:absolute;top:50px;left:200px"></button></div>',
    ],
    [
      'a list far down a text opened on purpose',
      '<div data-text-viewer style="height:300px;overflow-y:auto"><p style="height:600px">Terms</p><ul><li>One</li></ul></div>',
    ],
    [
      'a preview another frame cuts too',
      '<div style="height:80px;overflow:hidden;display:flex;flex-direction:column"><div style="position:relative;overflow:hidden;flex:1;min-height:0"><p style="margin-top:100px">line</p><button data-opens-text aria-label="Read all" style="position:absolute;inset:0;height:80px"></button></div></div>',
    ],
    [
      'the end of a preview below the screen of a page that stays still',
      '<div style="position:fixed;inset:0"><div style="position:relative;overflow:hidden;height:80px"><p style="margin-top:700px">line</p><button data-opens-text aria-label="Read all" style="position:absolute;inset:0;height:80px"></button></div></div>',
    ],
    [
      'rows that show below tall controls that stay',
      `<div style="position:sticky;top:0;height:300px;background:white">Filters</div><ul>${rows(3, 56)}</ul><div style="height:900px"></div>`,
    ],
    [
      'tight letters whose ink stays in the frame',
      '<p style="height:20px;overflow:hidden;line-height:20px;font-size:19px">Setlist</p>',
    ],
    [
      'rows drawn by an element without a box',
      `<ul style="height:120px;overflow-y:auto"><div style="display:contents">${rows(9, 50)}</div></ul>`,
    ],
  ])('says nothing for %s', async (_case, html) => {
    expect(await scan(html)).toEqual([]);
  });

  it('counts the arrows of a number in what its field lacks', async () => {
    const [defect] = await scan(
      '<input aria-label="Name" type="number" value="12345" style="font:16px serif;padding:0 5px;width:60px">',
    );
    expect(defect?.measure).toMatch(/^"12345" and its arrows take (?:5|6)\d px in 4\d px$/u);
  });

  it('asks for no whole row on a screen that may scroll', async () => {
    const html = `<ul style="height:40px;overflow-y:auto">${rows(5, 60)}</ul>`;
    const kinds = (await scan(html, false)).map(({ kind }) => kind);
    expect(kinds).not.toContain('no whole row');
  });
});
