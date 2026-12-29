import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchChromium } from '../browser/chromium.setup';

const SCRIPT = ['core', 'setup']
  .map((part) => readFileSync(`packages/shared/fitted-text/fitted-text.${part}.ts`, 'utf8'))
  .map((source) => source.replace(/^import \{[^}]*\} from '[^']*';$/gmu, ''))
  .map((source) => stripTypeScriptTypes(source.replaceAll(/^export /gmu, '')))
  .join('\n');
const FONT_FILE = 'apps/borsouvertures/site/src/styles/fonts/caprasimo.woff2';
const STYLE =
  '*{margin:0;padding:0;box-sizing:border-box}body{font:36px/1 Arial;width:300px}dl{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}div{min-width:0}dd{height:36px;line-height:36px}';
const COLUMNS = '<dl><div><dd>10/10</dd></div><div><dd>+70</dd></div><div><dd>x10</dd></div></dl>';

const opened: { browser?: Browser; page?: Page } = {};

function readPage(): Page {
  if (opened.page === undefined) throw new Error('no page');
  return opened.page;
}

async function change(script: string): Promise<void> {
  await readPage().evaluate(
    `(() => { ${script} })(); new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))))`,
  );
}

async function open(html: string): Promise<void> {
  const page = readPage();
  await page.goto('about:blank');
  await page.setContent(`<!doctype html><style>${STYLE}</style>${html}`);
  await page.evaluate(`${SCRIPT};keepLargeTextInItsBox()`);
  await change('');
}

async function measure(selector = 'dd'): Promise<{ readonly size: number; readonly over: number }> {
  return await readPage().evaluate(`(() => {
    const text = document.querySelector('${selector}'), range = document.createRange();
    range.selectNodeContents(text);
    const box = text.closest('div').getBoundingClientRect(), ink = range.getBoundingClientRect();
    return { size: parseFloat(getComputedStyle(text).fontSize), over: Math.max(0, Math.round(ink.right - box.right), Math.round(box.left - ink.left)) };
  })()`);
}

const readLineHeight = async (): Promise<string> =>
  await readPage().evaluate("getComputedStyle(document.querySelector('dd')).lineHeight");

// @FollowsBlueprint test-artifact-audit
describe('keepLargeTextInItsBox', () => {
  beforeAll(async () => {
    opened.browser = await launchChromium();
    opened.page = await opened.browser.newPage({ viewport: { width: 667, height: 375 } });
  });
  afterAll(async () => {
    await opened.browser?.close();
  });

  it('leaves a text that fits at its own size', async () => {
    await open(COLUMNS);
    expect(await measure()).toEqual({ size: 36, over: 0 });
  });

  it.each([
    ['a longer text', "document.querySelector('dd').firstChild.data = '1234567'"],
    ['a narrower column', "document.body.style.width = '200px'"],
    [
      'a wider font',
      "document.documentElement.append(Object.assign(document.createElement('style'), { textContent: 'dd{letter-spacing:.2em}' })); document.documentElement.dataset.look = 'wide'",
    ],
  ])('shrinks it for %s, and gives its size back', async (_case, script) => {
    await open(COLUMNS);
    await change(script);
    const tight = await measure();
    expect(tight.over).toBe(0);
    expect(tight.size).toBeLessThan(36);
    await change("document.body.style.width = '640px'");
    expect(await measure()).toEqual({ size: 36, over: 0 });
  });

  it('shrinks it when its font arrives late', async () => {
    const font = readFileSync(FONT_FILE, 'base64');
    await open(`<style>dl{font-family:Caprasimo,Arial}</style>${COLUMNS}`);
    await change(
      `const face = new FontFace('Caprasimo', 'url(data:font/woff2;base64,${font})'); document.fonts.add(face); face.load();`,
    );
    await readPage().waitForFunction("document.fonts.check('36px Caprasimo')");
    await change('');
    expect(await measure()).toMatchObject({ over: 0 });
  });

  it('fits a text added after the start before it is painted', async () => {
    await open('<main></main>');
    await readPage().evaluate(
      `document.querySelector('main').innerHTML = '<div style="width:90px"><dd>1 234</dd><dd id="long">1234567</dd></div>'; Promise.resolve()`,
    );
    expect(await measure('#long')).toMatchObject({ over: 0 });
  });

  it('follows the row that holds a box as wide as its text', async () => {
    await open('<div style="display:flex;width:300px"><dd>1234567</dd></div>');
    expect((await measure()).size).toBe(36);
    await change("document.querySelector('div').style.width = '90px'");
    expect(await measure()).toMatchObject({ over: 0 });
  });

  it.each([
    [
      'in a list that scrolls down',
      '<ul style="overflow-y:auto;height:300px"><div style="width:90px"><dd>1234567</dd></div></ul>',
    ],
    [
      'as an inline block',
      '<div style="width:90px"><dd style="display:inline-block">1234567</dd></div>',
    ],
    [
      'under two rows',
      '<div style="width:90px;display:flex"><section style="display:flex"><dd>1234567</dd></section></div>',
    ],
  ])('shrinks a text %s', async (_case, html) => {
    await open(html);
    expect(await measure()).toMatchObject({ over: 0 });
    expect((await measure()).size).toBeLessThan(36);
  });

  it('shrinks a small text that a class or a turned phone makes large', async () => {
    const large = '.large,.wide{font-size:12px}.large{font-size:36px}';
    const turned = '@media(orientation:landscape){.wide{font-size:36px}}';
    const box = '<div style="width:90px"><dd class="wide">1234567</dd></div>';
    await readPage().setViewportSize({ width: 375, height: 667 });
    await open(`<style>${large}${turned}</style>${box}`);
    expect((await measure()).size).toBe(12);
    await change("document.querySelector('dd').className = 'large'");
    expect(await measure()).toMatchObject({ over: 0 });
    await change("document.querySelector('dd').className = 'wide'");
    await readPage().setViewportSize({ width: 667, height: 375 });
    await change('');
    expect(await measure()).toMatchObject({ over: 0 });
    expect((await measure()).size).toBeGreaterThan(12);
  });

  it.each([
    ['a badge arrives', "badge('123')", 'badge.remove()'],
    ['a badge grows', "badge('').firstChild.data = '123'", "badge.firstChild.data = ''"],
    ['a word inside it grows', "dd.lastChild.textContent = '999'", "dd.lastChild.textContent = ''"],
  ])('fits it when %s, and gives its size back after', async (_case, grow, leave) => {
    await open(
      '<div style="display:flex;width:145px"><dd style="flex:none">1234567<small style="font-size:14px"></small></dd></div>',
    );
    const add =
      "const dd = document.querySelector('dd'); const badge = (text) => { const span = document.createElement('span'); span.id = 'badge'; span.style.cssText = 'font-size:14px;flex:none'; span.append(text); dd.before(span); return span; };";
    await change(`${add} ${grow}`);
    const tight = await measure();
    expect(tight.over).toBe(0);
    expect(tight.size).toBeLessThan(36);
    await change(
      `const dd = document.querySelector('dd'); const badge = document.querySelector('#badge'); ${leave}`,
    );
    expect(await measure()).toEqual({ size: 36, over: 0 });
  });

  it.each([
    [
      'in a line inside a holder with no box',
      '<div style="width:200px;white-space:nowrap"><small id="n"></small><span style="display:contents"><dd style="display:inline-block">1234567</dd></span></div>',
    ],
    [
      'beside a floating word',
      '<div style="width:200px"><small id="n" style="float:left"></small><dd style="white-space:nowrap">1234567</dd></div>',
    ],
    [
      'in a column that wraps',
      '<div style="width:200px;height:60px;display:flex;flex-flow:column wrap;align-content:start"><small id="n" style="height:50px"></small><dd style="flex:none">1234567</dd></div>',
    ],
  ])('fits it when a neighbour grows %s', async (_case, html) => {
    await open(html);
    await change("document.querySelector('#n').textContent = '99999'");
    expect(await measure()).toMatchObject({ over: 0 });
    expect((await measure()).size).toBeLessThan(36);
  });

  it('gives its line height back when the page writes a size', async () => {
    await open('<style>dd{line-height:1.2}</style><div style="width:90px"><dd>1234567</dd></div>');
    expect(await readLineHeight()).toBe('43.2px');
    await change("document.querySelector('dd').style.fontSize = '20px'");
    await change('');
    expect(await readLineHeight()).toBe('24px');
  });

  it('leaves the lines of what it holds, and a line height the page writes later', async () => {
    await open('<style>dd{line-height:1.2}</style><div style="width:90px"><dd>1234567</dd></div>');
    await change("document.querySelector('dd').style.lineHeight = '60px'");
    await change("document.querySelector('dd').className = 'next'");
    expect(await readLineHeight()).toBe('60px');
    await open(
      '<style>dd{line-height:1.2}</style><div style="width:90px"><dd>1234567<p style="font-size:14px">x</p></dd></div>',
    );
    expect(await measure()).toMatchObject({ over: 0 });
    expect(
      await readPage().evaluate("getComputedStyle(document.querySelector('p')).lineHeight"),
    ).toBe('16.8px');
  });

  it('follows a style that pushes it while another changes at every frame', async () => {
    await open(
      '<p id="busy">x</p><div style="display:flex;width:200px"><small id="n" style="flex:none"></small><dd style="flex:none">1234567</dd></div>',
    );
    await change(
      "const busy = document.querySelector('#busy'); const spin = (now) => { busy.style.opacity = String(now % 1); requestAnimationFrame(spin); }; requestAnimationFrame(spin); document.querySelector('#n').style.width = '100px'",
    );
    await change('');
    expect(await measure()).toMatchObject({ over: 0 });
  });

  it('writes nothing more on a shrunk text that moves for ever', async () => {
    await open(
      '<style>@keyframes slide{to{translate:200px}}</style><section style="animation:slide 1s infinite"><div style="width:90px"><dd>1234567</dd></div></section>',
    );
    const writes = await readPage().evaluate(
      "new Promise((done) => { let count = 0; const seen = new MutationObserver((changes) => { count += changes.length; }); seen.observe(document.querySelector('dd'), { attributes: true }); setTimeout(() => { done(count); }, 400); })",
    );
    expect(writes).toBe(0);
  });

  it('fits a large text that arrives inside one already shrunk', async () => {
    await open('<div style="width:90px"><dd>1234567</dd></div>');
    await change(
      `document.querySelector('dd').insertAdjacentHTML('beforeend', '<p class="late">123456</p>'); document.head.insertAdjacentHTML('beforeend', '<style>.late{font-size:40px}</style>')`,
    );
    expect(await measure('.late')).toMatchObject({ over: 0 });
  });

  it('gives its size back to a text that leaves the page and returns', async () => {
    await open('<div style="width:90px"><dd>1234567</dd></div>');
    await change("globalThis.kept = document.querySelector('dd'); kept.remove()");
    await change("document.querySelector('div').style.width = '640px'");
    await change("document.querySelector('div').append(kept)");
    expect(await measure()).toEqual({ size: 36, over: 0 });
  });

  it('keeps the height of its line, so what is under it stays in place', async () => {
    const readTop = async () =>
      await readPage().evaluate("document.querySelector('#under').getBoundingClientRect().top");
    await open(
      '<style>dd{height:auto;line-height:1}</style><div style="width:200px"><dd>1234567</dd><p id="under">x</p></div>',
    );
    const before = await readTop();
    await change("document.querySelector('div').style.width = '90px'");
    expect((await measure()).size).toBeLessThan(36);
    expect(await readTop()).toBe(before);
    await change("document.querySelector('div').style.width = '200px'");
    expect(await readPage().evaluate("document.querySelector('dd').style.lineHeight")).toBe('');
  });

  it('holds still a text whose size changes slowly', async () => {
    await open(
      '<style>dd{transition:font-size .1s}</style><div style="width:110px"><dd>1234567</dd></div>',
    );
    const sizes = await readPage().evaluate(
      "(async () => { const seen = new Set(); const end = performance.now() + 600; while (performance.now() < end) { await new Promise(requestAnimationFrame); seen.add(getComputedStyle(document.querySelector('dd')).fontSize); } return [...seen]; })()",
    );
    expect(sizes).toHaveLength(1);
    expect(await measure()).toMatchObject({ over: 0 });
    expect(await readPage().evaluate("document.querySelector('dd').style.transition")).toBe('');
  });

  it('never takes back a size the page writes later', async () => {
    await open('<div style="width:90px"><dd>1234567</dd></div>');
    await change("document.querySelector('dd').style.fontSize = '20px'");
    await change("document.querySelector('dd').className = 'next'");
    expect((await measure()).size).toBe(20);
    await change("globalThis.kept = document.querySelector('dd'); kept.remove()");
    await change("document.querySelector('div').append(kept)");
    expect((await measure()).size).toBe(20);
    await change("document.querySelector('dd').style.fontSize = ''");
    await change("document.querySelector('dd').className = 'last'");
    expect(await measure()).toMatchObject({ over: 0 });
  });

  it('waits for the end of a slide before it judges the row', async () => {
    const slide = '<style>@keyframes in{from{transform:translateX(200px)}}</style>';
    const row = '<div style="display:flex;width:300px"><dd style="animation:in .2s">123</dd></div>';
    await open(slide + row);
    expect((await measure()).size).toBe(36);
    await open(slide + row.replace('300px', '40px'));
    await readPage().waitForFunction("document.querySelector('dd').style.fontSize !== ''");
    expect(await measure()).toMatchObject({ over: 0 });
  });

  it.each([
    ['small text', '<div style="width:20px"><dd style="font:12px Arial">1234567</dd></div>', 12],
    [
      'a list that scrolls sideways',
      '<div data-scrolls-sideways style="width:90px;overflow-x:auto"><dd>1234567890</dd></div>',
      36,
    ],
    [
      'a text cut with dots',
      '<div style="width:90px"><dd style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">1234567890</dd></div>',
      36,
    ],
    [
      'a size the page computes itself',
      '<div style="width:90px"><dd style="font-size:30px">1234567890</dd></div>',
      30,
    ],
    [
      'a text its margin pulls out of the row',
      '<div style="display:flex;width:300px"><dd style="margin-left:-2px">1140</dd></div>',
      36,
    ],
    [
      'a word its margin pulls out of its block',
      '<div style="width:300px"><dd style="display:inline;margin-left:-2px">80</dd></div>',
      36,
    ],
    [
      'a tilted text',
      '<div style="width:100px;height:36px;rotate:-4deg"><dd style="line-height:20px;height:20px;width:max-content">1234</dd></div>',
      36,
    ],
    [
      'a text beside one hidden for the eye',
      '<div style="width:90px"><dd><span style="position:absolute;left:-200px;width:1px;overflow:hidden;white-space:nowrap">Answer</span>12</dd></div>',
      36,
    ],
  ])('leaves %s alone', async (_case, html, size) => {
    await open(html);
    expect((await measure()).size).toBe(size);
  });

  it('never goes under half of the size', async () => {
    await open('<div style="width:20px"><dd>1234567890</dd></div>');
    expect((await measure()).size).toBe(18);
  });
});
