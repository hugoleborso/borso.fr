import { describe, expect, it } from 'vitest';
import { readErrorTags } from './error-reporting.core';

describe('readErrorTags', () => {
  it('reads the text tags a named error carries', () => {
    const error = Object.assign(new Error('store'), { tags: { operation: 'write', attempt: 2 } });
    expect(readErrorTags({ tags: { operation: 'write', deckId: 'albin' } })).toEqual({
      operation: 'write',
      deckId: 'albin',
    });
    expect(readErrorTags({ tags: { operation: 'write', attempt: 2 } })).toEqual({
      operation: 'write',
    });
    expect(readErrorTags(error)).toEqual({ operation: 'write' });
  });

  it('answers no tag for anything else', () => {
    expect(readErrorTags(new Error('plain'))).toEqual({});
    expect(readErrorTags({ tags: 'operation' })).toEqual({});
    expect(readErrorTags({ tags: ['operation'] })).toEqual({});
    expect(readErrorTags(null)).toEqual({});
    expect(readErrorTags('error')).toEqual({});
    expect(readErrorTags([{ tags: { operation: 'write' } }])).toEqual({});
  });
});
