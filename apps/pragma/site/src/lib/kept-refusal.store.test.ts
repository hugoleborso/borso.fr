import { describe, expect, it } from 'vitest';
import {
  isRefusalQuiet,
  keepRefusalQuiet,
  letRefusalBeTold,
  noteKeptRefusal,
  readKeptRefusalKey,
} from './kept-refusal.store';

// @FollowsBlueprint test-pure-unit
describe('the refusals the outbox keeps', () => {
  it('are quiet until their caller heard them, and again once a sentence said them', () => {
    const answer = new Response(null, { status: 400 });
    noteKeptRefusal(answer, 'key-1');
    expect(readKeptRefusalKey(answer)).toBe('key-1');
    expect(isRefusalQuiet('key-1')).toBe(true);
    letRefusalBeTold('key-1');
    expect(isRefusalQuiet('key-1')).toBe(false);
    keepRefusalQuiet('key-1');
    expect(isRefusalQuiet('key-1')).toBe(true);
  });

  it('are told when nobody waits for them', () => {
    expect(readKeptRefusalKey(new Response())).toBeNull();
    expect(isRefusalQuiet('restored')).toBe(false);
  });
});
