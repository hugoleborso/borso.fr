import { SKETCH_REFUSALS } from '@domain/sketch.core';
import { describe, expect, it } from 'vitest';
import {
  describeRefusedChanges,
  describeRefusedNotice,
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

// @FollowsBlueprint test-pure-unit
describe('describeRefusedNotice', () => {
  it('tells the deletion, or the reason, unless the sentence above already did', () => {
    const onDeleted = { deleted: { name: null } };
    const refusal = { deleted: null };
    const silent = { isDeletionTold: false, isReasonTold: false };
    expect(describeRefusedNotice(onDeleted, false)).toEqual({ ...silent, isDeletionTold: true });
    expect(describeRefusedNotice(refusal, false)).toEqual({ ...silent, isReasonTold: true });
    expect(describeRefusedNotice(onDeleted, true)).toEqual(silent);
    expect(describeRefusedNotice(refusal, true)).toEqual(silent);
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeRefusedChanges', () => {
  const REFUSAL = {
    key: 'key-1',
    refusedAt: 1,
    deleted: null,
    root: 'tasks',
    isDeletion: false,
    typedTexts: [],
    typedNumbers: [],
    canSendAgain: false,
  };
  const FOLDED = { isUnfolded: false, isMessageCut: false };
  const WHOLE = {
    first: REFUSAL,
    isAlone: true,
    sentenceKey: 'common.changeRefused',
    isDeletionTold: false,
    isReasonTold: false,
    isPlaceTold: true,
    isWholeAbove: true,
    isStandInShown: false,
  };

  it('shows nothing when nothing was refused', () => {
    expect(describeRefusedChanges([], FOLDED)).toBeNull();
  });

  it('says all of one refusal that fits above', () => {
    expect(describeRefusedChanges([REFUSAL], FOLDED)).toEqual(WHOLE);
  });

  it('folds what does not fit, and keeps the place of the whole form', () => {
    const folding = { ...WHOLE, isWholeAbove: false, isStandInShown: true };
    expect(describeRefusedChanges([REFUSAL], { ...FOLDED, isMessageCut: true })).toEqual(folding);
    expect(describeRefusedChanges([REFUSAL], { ...FOLDED, isUnfolded: true })).toEqual({
      ...folding,
      isPlaceTold: false,
    });
  });

  it('folds one refusal that holds typed words', () => {
    const typed = { ...REFUSAL, typedTexts: ['Strings'] };
    expect(describeRefusedChanges([typed], FOLDED)).toEqual({
      ...WHOLE,
      first: typed,
      isWholeAbove: false,
    });
  });

  it('tells the reason of the server, or the deletion, of one refusal', () => {
    const explained = { ...REFUSAL, refusedWith: { error: 'inspiration-not-found' } };
    const onDeleted = { ...explained, deleted: { name: null } };
    expect(describeRefusedChanges([explained], FOLDED)).toMatchObject({
      isReasonTold: true,
      isDeletionTold: false,
    });
    expect(describeRefusedChanges([onDeleted], FOLDED)).toMatchObject({
      isReasonTold: false,
      isDeletionTold: true,
    });
  });

  it('only counts several refusals', () => {
    const onDeleted = {
      ...REFUSAL,
      deleted: { name: null },
      refusedWith: { error: 'inspiration-not-found' },
    };
    const explained = { ...onDeleted, deleted: null };
    const counted = {
      isAlone: false,
      sentenceKey: 'common.changesRefused',
      isDeletionTold: false,
      isReasonTold: false,
      isPlaceTold: false,
      isWholeAbove: false,
      isStandInShown: false,
    };
    expect(describeRefusedChanges([onDeleted, REFUSAL], FOLDED)).toEqual({
      ...counted,
      first: onDeleted,
    });
    expect(describeRefusedChanges([explained, REFUSAL], FOLDED)).toEqual({
      ...counted,
      first: explained,
    });
  });
});
