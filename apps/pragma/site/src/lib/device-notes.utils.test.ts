import { describe, expect, it } from 'vitest';
import { createDeviceNotes } from './device-notes.utils';
import { createFakeNoteStorage } from './outbox.test-utils';

// @FollowsBlueprint test-pure-unit
describe('createDeviceNotes', () => {
  it('reads in a later opening what an earlier one wrote, each name apart', () => {
    const storage = createFakeNoteStorage();
    createDeviceNotes(storage).write('a', [1, 2]);
    const notes = createDeviceNotes(storage);
    expect(notes.read('a')).toEqual([1, 2]);
    expect(notes.read('b')).toEqual([]);
  });

  it('remembers while it is open what the browser refused to write, then writes again', () => {
    const storage = createFakeNoteStorage();
    const notes = createDeviceNotes(storage);
    notes.write('a', ['old']);
    storage.isRefusing = true;
    notes.write('a', ['new']);
    expect(notes.read('a')).toEqual(['new']);
    expect(createDeviceNotes(storage).read('a')).toEqual(['old']);

    storage.isRefusing = false;
    notes.write('a', ['newer']);
    storage.setItem('a', '["from another tab"]');
    expect(notes.read('a')).toEqual(['from another tab']);
  });

  it.each([
    ['not json', []],
    ['{"key":"a"}', [{ key: 'a' }]],
  ])('reads a list from %s', (text, expected) => {
    const storage = createFakeNoteStorage();
    storage.setItem('a', text);
    expect(createDeviceNotes(storage).read('a')).toEqual(expected);
  });
});
