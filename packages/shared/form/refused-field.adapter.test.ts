import { afterEach, describe, expect, it } from 'vitest';
import { nameRefusedField } from './refused-field.adapter';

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
    await nameRefusedField('bar', PHONE_REFUSED);
    const phone = getElement('input');
    expect(document.activeElement).toBe(phone);
    expect(phone.validationMessage).toBe('At most 32 characters');
  });

  it('reads the control when the field draws it alone', async () => {
    draw('<textarea></textarea>');
    await nameRefusedField('bar', PHONE_REFUSED);
    expect(getElement('textarea').validationMessage).toBe('At most 32 characters');
  });

  it('forgets the reason at the next key, so the form can be sent again', async () => {
    const form = draw('<input />');
    await nameRefusedField('bar', PHONE_REFUSED);
    getElement('input').dispatchEvent(new Event('input', { bubbles: true }));
    expect(form.checkValidity()).toBe(true);
  });

  it('lets the form open the tab that hides the field before it takes focus', async () => {
    const form = draw('<input disabled />');
    const phone = getElement('input');
    form.addEventListener('invalid', () => phone.removeAttribute('disabled'), true);
    await nameRefusedField('bar', PHONE_REFUSED);
    expect(document.activeElement).toBe(phone);
  });

  it.each([
    ['cannot take focus', '<label for="phone">Phone</label><input disabled />', 'At most'],
    ['has a name', '<input aria-label="Phone" disabled />', 'Phone · At most'],
    ['has a label', '<label>Phone<input disabled /></label>', 'Phone · At most'],
    ['is no control', '<div>picked nothing</div>', 'At most'],
  ])('says it on the submit button when the field %s', async (_why, field, text) => {
    draw(field);
    await nameRefusedField('bar', PHONE_REFUSED);
    expect(getElement('button').validationMessage).toBe(`${text} 32 characters`);
  });

  it('throws when nothing on the screen can say it', async () => {
    document.body.innerHTML = '';
    await expect(nameRefusedField('bar', PHONE_REFUSED)).rejects.toThrow('phone is refused');
  });
});
