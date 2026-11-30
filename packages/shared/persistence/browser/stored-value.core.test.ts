import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseStoredList, parseStoredMap, parseStoredRecord } from './stored-value.core';

const entrySchema = z.object({ name: z.string() });
const settingsSchema = z.object({
  side: z.enum(['left', 'right']).catch('left'),
  size: z.number().catch(1),
});

// @FollowsBlueprint test-pure-unit
describe('parseStoredRecord', () => {
  it('reads back what was written', () => {
    expect(parseStoredRecord(JSON.stringify({ side: 'right', size: 3 }), settingsSchema)).toEqual({
      side: 'right',
      size: 3,
    });
  });

  it('keeps the other fields when one field no longer matches', () => {
    expect(parseStoredRecord(JSON.stringify({ side: 'retired', size: 3 }), settingsSchema)).toEqual(
      { side: 'left', size: 3 },
    );
  });

  it('answers nothing when nothing was stored', () => {
    expect(parseStoredRecord(null, entrySchema)).toBeNull();
  });

  it('answers nothing for text that is not JSON', () => {
    expect(parseStoredRecord('{not json', entrySchema)).toBeNull();
  });

  it('answers nothing for JSON the schema refuses', () => {
    expect(parseStoredRecord(JSON.stringify({ name: 42 }), entrySchema)).toBeNull();
  });
});

describe('parseStoredList', () => {
  it('reads back what was written', () => {
    expect(parseStoredList(JSON.stringify([{ name: 'Ada' }]), entrySchema)).toEqual([
      { name: 'Ada' },
    ]);
  });

  it('drops only the entry that no longer matches', () => {
    expect(
      parseStoredList(
        JSON.stringify([{ name: 'Ada' }, { name: 42 }, { name: 'Bob' }]),
        entrySchema,
      ),
    ).toEqual([{ name: 'Ada' }, { name: 'Bob' }]);
  });

  it('answers an empty list when nothing was stored', () => {
    expect(parseStoredList(null, entrySchema)).toEqual([]);
  });

  it('answers an empty list for JSON that is not a list', () => {
    expect(parseStoredList(JSON.stringify({ name: 'Ada' }), entrySchema)).toEqual([]);
  });
});

describe('parseStoredMap', () => {
  it('reads back what was written', () => {
    expect(parseStoredMap(JSON.stringify({ a: { name: 'Ada' } }), entrySchema)).toEqual({
      a: { name: 'Ada' },
    });
  });

  it('drops only the entry that no longer matches', () => {
    expect(
      parseStoredMap(JSON.stringify({ a: { name: 'Ada' }, b: { name: 42 } }), entrySchema),
    ).toEqual({ a: { name: 'Ada' } });
  });

  it('answers an empty map when nothing was stored', () => {
    expect(parseStoredMap(null, entrySchema)).toEqual({});
  });

  it('answers an empty map for JSON that is not a map', () => {
    expect(parseStoredMap(JSON.stringify(['a']), entrySchema)).toEqual({});
  });
});
