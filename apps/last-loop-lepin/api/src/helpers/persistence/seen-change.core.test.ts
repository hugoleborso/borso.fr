import { describe, expect, it } from 'vitest';
import {
  ChangeConflictError,
  listConflictingFields,
  readChangeConflict,
  refuseUnseenChange,
  seenValuesSchema,
} from './seen-change.core';

// @FollowsBlueprint test-pure-unit
describe('listConflictingFields', () => {
  const stored = {
    name: 'Ada',
    place: 'Col',
    notes: null,
    lineup: { ada: ['bass'], bob: [] },
    date: new Date('2026-12-26T19:00:00.000Z'),
  };

  it('names a field its author saw with another value than the stored one, and changes', () => {
    expect(listConflictingFields({ name: 'Louis' }, { name: 'Camille' }, stored)).toEqual(['name']);
    expect(
      listConflictingFields(
        { name: 'Louis', place: 'Lac' },
        { name: 'Camille', place: 'Plage' },
        stored,
      ),
    ).toEqual(['name', 'place']);
  });

  it('names no field whose author saw the stored value', () => {
    expect(listConflictingFields({ name: 'Ada' }, { name: 'Camille' }, stored)).toEqual([]);
    expect(listConflictingFields({ notes: null }, { notes: 'the start' }, stored)).toEqual([]);
  });

  it('names no field the change leaves alone, so two fields of one row are both kept', () => {
    expect(listConflictingFields({ name: 'Louis' }, { place: 'Plage' }, stored)).toEqual([]);
    expect(listConflictingFields({ name: 'Louis' }, { name: undefined }, stored)).toEqual([]);
  });

  it('names no field that types the value the row already holds', () => {
    expect(listConflictingFields({ name: 'Louis' }, { name: 'Ada' }, stored)).toEqual([]);
  });

  it('names nothing when the change says nothing seen, or sees a field the row lacks', () => {
    expect(listConflictingFields(undefined, { name: 'Camille' }, stored)).toEqual([]);
    expect(listConflictingFields({ colour: 'red' }, { colour: 'blue' }, stored)).toEqual([]);
  });

  it('compares a value as the reads answer it, whatever the order of its keys', () => {
    const seen = { lineup: { bob: [], ada: ['bass'] }, date: '2026-12-26T19:00:00.000Z' };
    const written = { lineup: { ada: ['drums'] }, date: '2026-12-27T19:00:00.000Z' };
    expect(listConflictingFields(seen, written, stored)).toEqual([]);
    expect(listConflictingFields({ lineup: { ada: [] } }, written, stored)).toEqual(['lineup']);
    expect(listConflictingFields({ notes: 'the start' }, { notes: '' }, stored)).toEqual(['notes']);
  });
});

describe('a date its author saw', () => {
  const stored = { date: new Date('2099-03-01T19:00:00.000Z'), notes: 'a' };

  it('is the stored one in whatever spelling names the same moment', () => {
    const written = { date: '2099-04-01T19:00:00Z' };
    expect(listConflictingFields({ date: '2099-03-01T19:00:00Z' }, written, stored)).toEqual([]);
    expect(listConflictingFields({ date: '2099-03-01T20:00:00+01:00' }, written, stored)).toEqual(
      [],
    );
    expect(listConflictingFields({ date: '2099-03-02T19:00:00Z' }, written, stored)).toEqual([
      'date',
    ]);
    expect(listConflictingFields({ date: null }, written, stored)).toEqual(['date']);
    expect(listConflictingFields({ date: 4_076_161_200_000 }, written, stored)).toEqual(['date']);
  });

  it('is no number, even one that reads as the year of the stored moment', () => {
    const newYear = { date: new Date('2099-01-01T00:00:00.000Z') };
    const written = { date: '2099-04-01T19:00:00Z' };
    expect(listConflictingFields({ date: '2099' }, written, newYear)).toEqual([]);
    expect(listConflictingFields({ date: 2099 }, written, newYear)).toEqual(['date']);
  });

  it('conflicts with no change that writes the stored moment in another spelling', () => {
    const seen = { date: '2099-02-01T19:00:00Z' };
    expect(listConflictingFields(seen, { date: '2099-03-01T20:00:00+01:00' }, stored)).toEqual([]);
    expect(listConflictingFields(seen, { date: new Date(stored.date) }, stored)).toEqual([]);
  });
});

describe('readChangeConflict', () => {
  it('reads the refusal of a conflicting change, and nothing of another failure', () => {
    expect(readChangeConflict(new ChangeConflictError(['name']))).toEqual({
      error: 'change-conflict',
      fields: ['name'],
    });
    expect(new ChangeConflictError(['name'])).toMatchObject({
      name: 'ChangeConflictError',
      message: 'change-conflict',
    });
    expect(readChangeConflict(new Error('change-conflict'))).toBeNull();
  });

  it('takes what was seen as any value under a field name', () => {
    expect(seenValuesSchema.parse({ name: 'Louis', notes: null })).toEqual({
      name: 'Louis',
      notes: null,
    });
    expect(seenValuesSchema.safeParse(['Louis']).success).toBe(false);
  });
});

function refuse(): void {
  refuseUnseenChange({ name: 'Louis' }, { name: 'Camille' }, { name: 'Ada' });
}

describe('refuseUnseenChange', () => {
  it('refuses a change of a field its author did not see, and names the field', () => {
    expect(refuse).toThrow(ChangeConflictError);
    expect(refuse).toThrow(expect.objectContaining({ fields: ['name'] }));
  });

  it('lets through a change whose author saw the stored value', () => {
    expect(() =>
      refuseUnseenChange({ name: 'Ada' }, { name: 'Camille' }, { name: 'Ada' }),
    ).not.toThrow();
  });
});
