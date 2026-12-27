import { describe, expect, it } from 'vitest';
import { nameWhatWasSeen, pickChangedFields, reopenRecord } from './changed-fields.utils';

const OPENED = { name: 'Lépin', seats: 50, stations: [{ id: 'lac' }] };

// @FollowsBlueprint test-pure-unit
describe('pickChangedFields', () => {
  it('keeps the changed fields alone, down to an emptied one', () => {
    expect(pickChangedFields(OPENED, { ...OPENED, name: '' })).toEqual({ name: '' });
  });

  it('compares a list by what it holds', () => {
    expect(pickChangedFields(OPENED, { ...OPENED, stations: [{ id: 'lac' }] })).toEqual({});
    expect(pickChangedFields(OPENED, { ...OPENED, stations: [{ id: 'col' }] })).toEqual({
      stations: [{ id: 'col' }],
    });
  });
});

describe('nameWhatWasSeen', () => {
  it('sends beside each changed field the value its author saw', () => {
    expect(nameWhatWasSeen(OPENED, { seats: 60 })).toEqual({ seats: 60, seen: { seats: 50 } });
  });

  it('sends null for a field the record did not hold', () => {
    expect(nameWhatWasSeen({}, { seats: 60 })).toEqual({ seats: 60, seen: { seats: null } });
  });

  it('names the fields it is told, when the record calls them otherwise', () => {
    expect(nameWhatWasSeen(OPENED, { title: 'Col' }, ['name'])).toEqual({
      title: 'Col',
      seen: { name: 'Lépin' },
    });
  });
});

describe('reopenRecord', () => {
  const readValues = (record: typeof OPENED) => ({ name: record.name, seats: `${record.seats}` });
  const sent = { seen: OPENED, edited: { name: 'Lépin', seats: '60' } };

  it('shows what the server saved, and keeps what was typed while it saved', () => {
    const stored = { ...OPENED, name: 'Renamed by another', seats: 60 };
    const typed = { name: 'Lépin', seats: '61' };
    expect(reopenRecord(sent, sent.edited, { stored, refusal: null }, readValues)).toEqual({
      seen: stored,
      edited: { name: 'Renamed by another', seats: '60' },
    });
    expect(reopenRecord(sent, typed, { stored, refusal: null }, readValues).edited).toEqual({
      name: 'Renamed by another',
      seats: '61',
    });
  });

  it('shows a saved change as the server wrote it, not as it was typed', () => {
    const spaced = { seen: OPENED, edited: { name: ' Mine ', seats: '50' } };
    const stored = { ...OPENED, name: 'Mine' };
    expect(reopenRecord(spaced, spaced.edited, { stored, refusal: null }, readValues)).toEqual({
      seen: stored,
      edited: { name: 'Mine', seats: '50' },
    });
  });

  it('keeps the refused change on top of what the server holds', () => {
    const stored = { ...OPENED, name: 'Renamed by another', seats: 55 };
    const refusal = new Error('refused');
    expect(reopenRecord(sent, sent.edited, { stored, refusal }, readValues)).toEqual({
      seen: stored,
      edited: { name: 'Renamed by another', seats: '60' },
    });
  });
});
