import { describe, expect, it } from 'vitest';
import { confirmUpdate } from './tool-confirmation.core';

// @FollowsBlueprint test-pure-unit
describe('confirmUpdate', () => {
  it('names the fields that were given, null included, and none that were left out', () => {
    expect(confirmUpdate('song-1', { title: 'Creep', album: null, notes: undefined })).toEqual({
      id: 'song-1',
      updated: ['title', 'album'],
    });
  });

  it('never names what the assistant saw as a field it changed', () => {
    expect(confirmUpdate('song-1', { title: 'Creep', seen: { title: 'Crep' } })).toEqual({
      id: 'song-1',
      updated: ['title'],
    });
  });
});
