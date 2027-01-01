import { describe, expect, it } from 'vitest';
import {
  isWritten,
  buildFieldMarker,
  isLeftBlank,
  composeRefusalLine,
  listBlankNames,
  selectShownRefusal,
} from './refused-field.core';

const PHONE = { fieldName: 'contactPhone', text: 'At most 32 characters' };
const CITY = { fieldName: 'city', text: 'Fill this in' };

// @FollowsBlueprint test-pure-unit
describe('selectShownRefusal', () => {
  it('names the refused field that stands highest on the screen', () => {
    const shown = ['name', 'city', 'contactPhone'].map((name) => buildFieldMarker('bar', name));
    expect(selectShownRefusal('bar', shown, [PHONE, CITY])).toEqual(CITY);
  });

  it('names the first refusal when the screen shows none of the refused fields', () => {
    const shown = [buildFieldMarker('bar', 'name'), buildFieldMarker('other', 'city')];
    expect(selectShownRefusal('bar', shown, [PHONE, CITY])).toEqual(PHONE);
  });
});

describe('composeRefusalLine', () => {
  it('puts the label of the field before the reason', () => {
    expect(composeRefusalLine(' Phone ', PHONE.text)).toBe('Phone · At most 32 characters');
  });

  it.each([null, undefined, '  '])('says the reason alone for a label of %j', (label) => {
    expect(composeRefusalLine(label, PHONE.text)).toBe('At most 32 characters');
  });
});

describe('isLeftBlank', () => {
  it.each([
    [{ isConnected: true, required: true, type: 'text', value: ' ' }, true],
    [{ isConnected: true, required: true, type: 'text', value: 'Camille' }, false],
    [{ isConnected: true, required: true, type: 'password', value: ' ' }, false],
    [{ isConnected: true, required: true, type: 'password', value: '' }, true],
    [{ isConnected: true, required: false, type: 'text', value: '' }, false],
    [{ isConnected: false, required: true, type: 'text', value: '' }, false],
    [null, false],
    [{ isConnected: true, type: 'button', value: '' }, false],
  ])('reads %j as left blank: %s', (field, isBlank) => {
    expect(isLeftBlank(field)).toBe(isBlank);
  });
});

describe('listBlankNames', () => {
  it('names the required fields left blank, in the order of the form', () => {
    const blank = { isConnected: true, required: true, type: 'text', value: '' };
    const controls = new Map([
      ['name', blank],
      ['city', { ...blank, value: 'Lyon' }],
      ['phone', null],
      ['email', blank],
    ]);
    expect(listBlankNames(controls)).toEqual(['name', 'email']);
  });
});

describe('isWritten', () => {
  it.each([
    ['https://calendar.example/basic.ics', true],
    [' ', false],
    ['', false],
    [undefined, false],
    [3, false],
  ])('reads %j', (value, expected) => {
    expect(isWritten(value)).toBe(expected);
  });
});
