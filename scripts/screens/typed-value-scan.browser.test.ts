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
  await page.goto('about:blank');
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
    ['text', '', '70000 characters'],
    ['tel', '', '70000 characters'],
    ['email', '', '70000 characters'],
    ['text', 'maxlength="50"', '50 characters'],
  ])(
    'names the button a too long value greys in a field of type %s %s',
    async (type, attributes, held) => {
      const defects = await scan(
        `<input aria-label="Phone" type="${type}" ${attributes} oninput="judge(this.value)"><button type="button">Save</button><script>const judge = (phone) => { document.querySelector('button').disabled = phone.length > 45 }</script>`,
      );
      expect(defects).toEqual([
        {
          kind: 'greyed by a typed value',
          element: 'button "Save"',
          measure: `cannot be pressed and says nothing when "Phone" holds ${held}`,
        },
      ]);
    },
  );

  it.each([
    ['number', 'Number(value) > 100000', '"999999999999"'],
    ['number', "value !== '' && Number(value) < 0", '"-1"'],
    ['date', "value > '2100-01-01'", '"9999-12-31"'],
    ['date', "value !== '' && value < '2000-01-01'", '"0001-01-01"'],
    ['time', "value > '22:00'", '"23:59"'],
    ['datetime-local', "value > '2100-01-01'", '"9999-12-31T23:59"'],
  ])('names the button a %s field greys when %s', async (type, condition, held) => {
    const defects = await scan(
      `<input aria-label="Limit" type="${type}" oninput="judge(this.value)"><button type="button">Save</button><script>const judge = (value) => { document.querySelector('button').disabled = ${condition} }</script>`,
    );
    expect(defects.map(({ measure }) => measure)).toEqual([
      `cannot be pressed and says nothing when "Limit" holds ${held}`,
    ]);
  });

  it('types a number too high in a text field that asks for digits', async () => {
    const defects = await scan(
      `<input aria-label="Capacity" inputmode="numeric" oninput="judge(this.value)"><button type="button">Save</button><script>const judge = (seats) => { document.querySelector('button').disabled = Number(seats) > 100000 }</script>`,
    );
    expect(defects).toHaveLength(1);
  });

  it('types a long address in a text that asks for one, which Chromium judges at once', async () => {
    const defects = await scan(
      `<textarea aria-label="Email" inputmode="email" oninput="judge(this.value)"></textarea><button type="button">Save</button><script>const judge = (address) => { const field = document.createElement('input'); field.type = 'email'; field.value = address; document.querySelector('button').disabled = address.length > 45 && field.validationMessage === '' }</script>`,
    );
    expect(defects).toHaveLength(1);
  });

  it('names the button that only a second filled field frees', async () => {
    const defects = await scan(
      `<input aria-label="Name"><input aria-label="Code"><button type="button" disabled>Join</button><script>addEventListener('input', () => { const [name, code] = document.querySelectorAll('input'); document.querySelector('button').disabled = name.value === '' || code.value === '' })</script>`,
    );
    expect(defects).toHaveLength(1);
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
