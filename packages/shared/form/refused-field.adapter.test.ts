import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type FormOnScreen,
  listBlankFields,
  nameRefusedField,
  readEditedControl,
  readPressedButton,
} from './refused-field.adapter';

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

function getButton(): HTMLButtonElement {
  const button = document.querySelector('button');
  if (button === null) throw new Error('no button was drawn');
  return button;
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
    form.addEventListener(
      'invalid',
      (event) => {
        phone.removeAttribute('disabled');
        event.preventDefault();
        expect(event.defaultPrevented).toBe(true);
      },
      { capture: true, once: true },
    );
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
    const pressed = getButton();
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    expect(pressed.validationMessage).toBe('At most 32 characters');
    pressed.click();
    expect([pressed.type, pressed.validationMessage]).toEqual(['button', '']);
  });

  it('waits for the button greyed while the form was judged', async () => {
    document.body.innerHTML = '<button type="button" disabled>Save</button>';
    const pressed = getButton();
    let isHeard = false;
    pressed.addEventListener('invalid', () => {
      isHeard = true;
    });
    requestAnimationFrame(() => pressed.removeAttribute('disabled'));
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    expect(isHeard).toBe(true);
  });

  it('stops waiting for a button that stays greyed, and waits for none that is not', async () => {
    const nextFrame = vi.spyOn(globalThis, 'requestAnimationFrame');
    for (const [attribute, frames] of [
      ['disabled', 10],
      ['', 0],
    ] as const) {
      document.body.innerHTML = `<button type="button" ${attribute}>Save</button>`;
      nextFrame.mockClear();
      await nameRefusedField({ ...BAR, pressed: getButton() }, PHONE_REFUSED);
      expect(nextFrame).toHaveBeenCalledTimes(frames);
    }
    nextFrame.mockRestore();
  });

  it('forgets the reason once, even at an act the screen keeps for itself', async () => {
    document.body.innerHTML = '<i></i><button type="button">Save</button>';
    const pressed = getButton();
    pressed.addEventListener('click', (event) => event.stopPropagation());
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    pressed.click();
    expect(pressed.validationMessage).toBe('');
    pressed.type = 'reset';
    document.querySelector('i')?.click();
    expect(pressed.type).toBe('reset');
  });

  it('leaves the keyboard of a field as it was', async () => {
    draw('<input type="email" />');
    await nameRefusedField(BAR, PHONE_REFUSED);
    expect(getElement('input').type).toBe('email');
  });

  it('names the highest refused field of the screen, whatever the order of the refusals', async () => {
    document.body.innerHTML = ['name', 'phone']
      .map((field) => `<template data-form-field="bar ${field}"></template><input id="${field}" />`)
      .join('');
    await nameRefusedField(BAR, [...PHONE_REFUSED, { fieldName: 'name', text: 'Fill this in' }]);
    expect(getElement('#name').validationMessage).toBe('Fill this in');
    expect(getElement('#phone').validationMessage).toBe('');
  });

  it('gives the reason alone for a field that can have no label', async () => {
    document.body.innerHTML = '<input type="hidden" /><button type="button">Save</button>';
    const hidden = document.querySelector('input');
    if (hidden === null) throw new Error('no input was drawn');
    const editedControls = new Map([['phone', hidden]]);
    await nameRefusedField({ ...BAR, editedControls, pressed: getButton() }, PHONE_REFUSED);
    expect(getButton().validationMessage).toBe('At most 32 characters');
  });

  it('leaves a button that wrote no type without one', async () => {
    document.body.innerHTML = '<button>Save</button>';
    const pressed = getButton();
    await nameRefusedField({ ...BAR, pressed }, PHONE_REFUSED);
    pressed.click();
    expect(pressed.getAttribute('type')).toBeNull();
  });

  it('speaks on the submit button of its own form', async () => {
    draw('<input disabled />');
    const own = document.body.innerHTML.replace(
      '<button',
      '<button type="button">Back</button><button',
    );
    document.body.innerHTML = `<form><button type="submit">Other</button></form>${own}`;
    await nameRefusedField(BAR, PHONE_REFUSED);
    const speaking = [...document.querySelectorAll('button')].filter(
      (button) => !button.validity.valid,
    );
    expect(speaking.map((button) => button.textContent)).toEqual(['Save']);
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

function readDuring<Result>(target: Element, type: string, read: () => Result): Result[] {
  const seen: Result[] = [];
  target.addEventListener(type, (event) => {
    event.preventDefault();
    seen.push(read());
  });
  return seen;
}

describe('what the person acted on', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('is nothing outside any act', () => {
    expect([readPressedButton(), readEditedControl()]).toEqual([null, null]);
  });

  it('is the button around the icon that was pressed', () => {
    document.body.innerHTML = '<button type="button"><i></i></button>';
    const icon = document.querySelector('i');
    if (icon === null) throw new Error('no icon was drawn');
    const pressed = readDuring(icon, 'click', readPressedButton);
    icon.click();
    expect(pressed).toEqual([getElement('button')]);
  });

  it('is the button that sent the form, and none when the form sent itself', () => {
    const form = draw('<input />');
    const pressed = readDuring(form, 'submit', readPressedButton);
    form.requestSubmit(document.querySelector('button'));
    form.requestSubmit();
    expect(pressed).toEqual([getElement('button'), null]);
  });

  it.each([
    ['input', '<input />'],
    ['select', '<select></select>'],
    ['textarea', '<textarea></textarea>'],
  ])('is the %s typed in', (selector, field) => {
    draw(field);
    const control = getElement(selector);
    const edited = readDuring(control, 'input', readEditedControl);
    control.dispatchEvent(new Event('input'));
    expect(edited).toEqual([control]);
  });

  it('is no control when the act is on something else', () => {
    draw('<input />');
    const button = getElement('button');
    const edited = readDuring(button, 'click', readEditedControl);
    button.click();
    expect(edited).toEqual([null]);
  });
});
