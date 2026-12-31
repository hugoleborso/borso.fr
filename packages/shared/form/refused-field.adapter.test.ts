import { afterEach, describe, expect, it } from 'vitest';
import { type FormOnScreen, listBlankFields, nameRefusedField } from './refused-field.adapter';

const BAR: FormOnScreen = { formId: 'bar', editedControls: new Map(), pressed: null };
const PHONE_REFUSED = [{ fieldName: 'phone', text: 'At most 32 characters' }] as const;

function draw(field: string): HTMLFormElement {
  document.body.innerHTML = `<form><template data-form-field="bar phone"></template>${field}<button type="submit">Save</button></form>`;
  const form = document.querySelector('form');
  if (form === null) throw new Error('no form was drawn');
  return form;
}

type Speaker = HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement;

function getElement(selector: string): Speaker {
  const element = document.querySelector<Speaker>(selector);
  if (element === null) throw new Error(`${selector} is not on the page`);
  return element;
}

// @FollowsBlueprint test-pure-unit
describe('nameRefusedField', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('brings the refused field to focus and gives it the reason', async () => {
    draw('<label>Phone <input /></label>');
    await nameRefusedField(BAR, PHONE_REFUSED);
    const phone = getElement('input');
    expect(document.activeElement).toBe(phone);
    expect(phone.validationMessage).toBe('At most 32 characters');
  });

  it('reads the control when the field draws it alone', async () => {
    draw('<textarea></textarea>');
    await nameRefusedField(BAR, PHONE_REFUSED);
    expect(getElement('textarea').validationMessage).toBe('At most 32 characters');
  });

  it('forgets the reason at the next key, so the form can be sent again', async () => {
    const form = draw('<input />');
    await nameRefusedField(BAR, PHONE_REFUSED);
    getElement('input').dispatchEvent(new Event('input', { bubbles: true }));
    expect(form.checkValidity()).toBe(true);
  });

  it('lets the form open the tab that hides the field before it takes focus', async () => {
    const form = draw('<input disabled />');
    const phone = getElement('input');
    form.addEventListener('invalid', () => phone.removeAttribute('disabled'), true);
    await nameRefusedField(BAR, PHONE_REFUSED);
    expect(document.activeElement).toBe(phone);
  });

  it.each([
    ['cannot take focus', '<label for="phone">Phone</label><input disabled />', 'At most'],
    ['has a name', '<input aria-label="Phone" disabled />', 'Phone · At most'],
    ['has a label', '<label>Phone<input disabled /></label>', 'Phone · At most'],
    ['is no control', '<div>picked nothing</div>', 'At most'],
  ])('says it on the submit button when the field %s', async (_why, field, text) => {
    draw(field);
    await nameRefusedField(BAR, PHONE_REFUSED);
    expect(getElement('button').validationMessage).toBe(`${text} 32 characters`);
  });

  it('finds the field no marker stands beside by the control it was typed in', async () => {
    document.body.innerHTML = '<input />';
    const phone = getElement('input');
    if (!(phone instanceof HTMLInputElement)) throw new TypeError('no input was drawn');
    await nameRefusedField({ ...BAR, editedControls: new Map([['phone', phone]]) }, PHONE_REFUSED);
    expect(phone.validationMessage).toBe('At most 32 characters');
  });

  it('speaks on the pressed button, then gives it back its type', async () => {
    document.body.innerHTML = '<button type="button">Save</button>';
    const pressed = getElement('button');
    if (!(pressed instanceof HTMLButtonElement)) throw new TypeError('no button was drawn');
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    expect(pressed.validationMessage).toBe('At most 32 characters');
    pressed.click();
    expect([pressed.type, pressed.validationMessage]).toEqual(['button', '']);
  });

  it('waits for the button greyed while the form was judged', async () => {
    document.body.innerHTML = '<button type="button" disabled>Save</button>';
    const pressed = getElement('button');
    if (!(pressed instanceof HTMLButtonElement)) throw new TypeError('no button was drawn');
    let isHeard = false;
    pressed.addEventListener('invalid', () => {
      isHeard = true;
    });
    requestAnimationFrame(() => pressed.removeAttribute('disabled'));
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    expect(isHeard).toBe(true);
  });

  it('throws when nothing on the screen can say it', async () => {
    document.body.innerHTML = '';
    await expect(nameRefusedField(BAR, PHONE_REFUSED)).rejects.toThrow('phone is refused');
  });
});

describe('listBlankFields', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    ['holds one space', '<input required value=" " />', ['phone']],
    ['holds a value', '<input required value="06" />', []],
    ['is optional', '<input value=" " />', []],
    ['is a password', '<input type="password" required value=" " />', []],
  ])('reads a field that %s', (_why, field, blanks) => {
    draw(field);
    expect(listBlankFields(BAR)).toEqual(blanks);
  });
});
