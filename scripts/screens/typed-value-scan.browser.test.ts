import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchChromium } from '../browser/chromium.setup';
import type { TypedValueDefect } from './typed-value-scan';
import { TYPED_VALUE_SCAN } from './typed-value-scan-script';

const opened: { browser?: Browser; page?: Page } = {};
const CODE = '<input aria-label="Code" maxlength="5" oninput="judge(this.value)">';

async function scan(html: string): Promise<readonly TypedValueDefect[]> {
  const { page } = opened;
  if (page === undefined) throw new Error('no page');
  await page.setContent(`<!doctype html>${html}`);
  return await page.evaluate(TYPED_VALUE_SCAN);
}

// @FollowsBlueprint test-artifact-audit
describe('scanTypedValues', () => {
  beforeAll(async () => {
    opened.browser = await launchChromium();
    opened.page = await opened.browser.newPage({ viewport: { width: 375, height: 553 } });
  });
  afterAll(async () => {
    await opened.browser?.close();
  });

  it('names the button a typed value greys, whatever draws it', async () => {
    const defects = await scan(
      `${CODE}<div role="button" aria-disabled="true">Join</div><script>const judge = (code) => document.querySelector('div').setAttribute('aria-disabled', String(code.length < 5))</script>`,
    );
    expect(defects).toEqual([
      {
        kind: 'greyed by a typed value',
        element: 'button "Join"',
        measure: 'cannot be pressed and says nothing when "Code" holds "" or " " or "a" or "12"',
      },
    ]);
  });

  it.each([
    [
      'points at the line that says why',
      `${CODE}<button type="button" disabled aria-describedby="why">Join</button><p id="why">Five letters</p><script>const judge = (code) => { document.querySelector('button').disabled = code.length < 5 }</script>`,
    ],
    [
      'no value frees',
      `${CODE}<button type="button" disabled>Join</button><script>const judge = () => null</script>`,
    ],
  ])('accepts a greyed button that %s', async (_case, html) => {
    expect(await scan(html)).toEqual([]);
  });

  it('names the press that sends nothing and says nothing on one space', async () => {
    const defects = await scan(
      '<form onsubmit="event.preventDefault()"><label>Title <input></label><button>Add</button></form>',
    );
    expect(defects).toEqual([
      {
        kind: 'silent press',
        element: 'button "Add"',
        measure: 'sends nothing and says nothing when "Title" holds one space',
      },
    ]);
  });

  it.each([
    ['the browser names the field', '', 'required type="email"'],
    ['the page writes a sentence', "document.body.append('Give it a title')", ''],
    ['the form is sent', "fetch('/api/songs').catch(() => null)", ''],
  ])('accepts a press when %s', async (_case, answer, attributes) => {
    const html = `<form onsubmit="event.preventDefault(); ${answer}"><label>Title <input ${attributes}></label><button>Add</button></form>`;
    expect(await scan(html)).toEqual([]);
  });
});
