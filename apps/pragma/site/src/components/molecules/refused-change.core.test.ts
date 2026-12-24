import { describe, expect, it } from 'vitest';
import {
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
  const refusal = {
    key: 'a',
    root: 'tasks',
    isDeletion: false,
    typedTexts: [],
    typedNumbers: [],
    canSendAgain: false,
  };
  const setAside = { ...refusal, canSendAgain: true };

  it.each([
    ['common.changeRefused', [refusal]],
    ['common.changeNotSaved', [setAside]],
    ['common.changesRefused', [refusal, setAside]],
  ])('says %s', (key, refused) => {
    expect(selectRefusalSentenceKey(refused)).toBe(key);
  });
});
