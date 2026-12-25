import { SKETCH_REFUSALS } from '@domain/sketch.core';
import { describe, expect, it } from 'vitest';
import {
  hasMoreToShow,
  hasRefusalReason,
  selectNumberLabelKey,
  selectRefusalSentenceKey,
  selectSectionLabelKey,
} from './refused-change.core';

// @FollowsBlueprint test-pure-unit
describe('selectSectionLabelKey', () => {
  it('names the section a refused change belongs to', () => {
    expect(selectSectionLabelKey('tasks')).toBe('nav.tasks');
    expect(selectSectionLabelKey('gear-items')).toBe('gear.title');
  });

  it('names the account for a root with no section of its own, such as notifications', () => {
    expect(selectSectionLabelKey('notifications')).toBe('account.title');
  });
});

describe('selectNumberLabelKey', () => {
  it('names a number as its own form does', () => {
    expect(selectNumberLabelKey('bars', 'capacity')).toBe('bars.capacity');
    expect(selectNumberLabelKey('sessions', 'capacity')).toBe('sessions.capacity');
    expect(selectNumberLabelKey('setlists', 'capo')).toBe('setlist.capo');
    expect(selectNumberLabelKey('bars', 'capo')).toBe('setlist.capo');
  });
});

describe('selectRefusalSentenceKey', () => {
  it.each([
    ['common.changeRefused', {}, true],
    ['common.changeNotSaved', { canSendAgain: true }, true],
    ['common.changesRefused', { canSendAgain: true }, false],
    ['common.changesRefused', { deleted: { name: null } }, false],
    ['common.changeOnDeleted', { deleted: { name: null } }, true],
    ['common.alreadyDeleted', { deleted: { name: null }, isDeletion: true }, true],
  ])('says %s', (key, over, isAlone) => {
    const refusal = { canSendAgain: false, isDeletion: false, deleted: null, ...over };
    expect(selectRefusalSentenceKey(refusal, isAlone)).toBe(key);
  });
});

describe('hasRefusalReason', () => {
  it.each([
    ['another song holds the track', { error: 'deezer-track-taken', songId: 'a', songTitle: 'b' }],
    ['the inspiration is gone', { error: 'inspiration-not-found' }],
    ['the sketch refuses it', { error: SKETCH_REFUSALS[0] }],
  ])('holds when the server says that %s', (_reason, answer) => {
    expect(hasRefusalReason(answer)).toBe(true);
  });

  it.each([undefined, null, { error: 'no' }])('does not hold for %o', (answer) => {
    expect(hasRefusalReason(answer)).toBe(false);
  });
});

describe('hasMoreToShow', () => {
  it.each([
    ['a refusal with nothing typed', [], [], false, false],
    ['a refused text', ['Strings'], [], false, true],
    ['a refused number', [], [{ name: 'capo', values: [2] }], false, true],
    ['a change to send again', [], [], true, true],
  ] as const)('judges %s', (_change, typedTexts, typedNumbers, canSendAgain, expected) => {
    expect(hasMoreToShow({ typedTexts, typedNumbers, canSendAgain })).toBe(expected);
  });
});
