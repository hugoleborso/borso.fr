import { describe, expect, it } from 'vitest';
import { HANDED_OVER } from './earlier-change.core';
import type { RefusedChange } from './refused-changes.core';
import { describeToldRefusal } from './told-refusals.core';

const METADATA = {
  memberId: 'member-1',
  madeAt: 1,
  serverErrors: 0,
  tries: 1,
  isOverdueReported: false,
  things: [],
};

function buildRefusal(over: Partial<RefusedChange> = {}): RefusedChange {
  return {
    key: 'key-1',
    memberId: 'member-1',
    request: 'updateSong',
    metadata: METADATA,
    mutations: [
      {
        collection: 'songs',
        type: 'update',
        key: 'song-1',
        original: { title: 'Naima' },
        modified: { title: 'So What', createdAt: '2026-12-25' },
        changes: { title: 'So What' },
      },
    ],
    status: 409,
    body: { error: 'taken' },
    refusedAt: 2,
    ...over,
  };
}

// @FollowsBlueprint test-pure-unit
describe('describeToldRefusal', () => {
  it('tells the words typed in the fields that changed, and what the server said', () => {
    expect(describeToldRefusal(buildRefusal(), 'songs')).toEqual({
      key: 'key-1',
      root: 'songs',
      createdId: undefined,
      isDeletion: false,
      typedTexts: ['So What'],
      typedNumbers: [],
      refusedWith: { error: 'taken' },
      canSendAgain: false,
    });
  });

  it('names the row of a creation, and shows no moment the phone noted', () => {
    const [update] = buildRefusal().mutations;
    if (update === undefined) throw new Error('the refusal holds no row');
    const created = { title: 'So What', createdAt: '2026-12-25', updatedAt: '2026-12-25' };
    const refused = buildRefusal({ mutations: [{ ...update, type: 'insert', changes: created }] });
    expect(describeToldRefusal(refused, 'songs')).toMatchObject({
      createdId: 'song-1',
      typedTexts: ['So What'],
    });
  });

  it('tells a deletion, and lets a change answered 500 leave again', () => {
    const [update] = buildRefusal().mutations;
    if (update === undefined) throw new Error('the refusal holds no row');
    const refused = buildRefusal({
      mutations: [{ ...update, type: 'delete', changes: {} }],
      status: 500,
    });
    expect(describeToldRefusal(refused, 'songs')).toMatchObject({
      isDeletion: true,
      canSendAgain: true,
      typedTexts: [],
    });
  });

  it('reads what a request asked apart from its rows, before the rows', () => {
    const refused = buildRefusal({ metadata: { ...METADATA, input: { score: 7 } } });
    expect(describeToldRefusal(refused, 'mastery')).toMatchObject({
      typedTexts: [],
      typedNumbers: [{ name: 'score', values: [7] }],
    });
  });

  it('reads the words of a change of the earlier version in its body', () => {
    const input = {
      root: 'tasks',
      method: 'PUT',
      path: '/api/tasks/1',
      body: '{"title":"Strings"}',
      headers: {},
    };
    const refused = buildRefusal({
      request: HANDED_OVER,
      metadata: { ...METADATA, input },
      mutations: [],
    });
    expect(describeToldRefusal(refused, () => 'tasks')).toMatchObject({
      root: 'tasks',
      isDeletion: false,
      typedTexts: ['Strings'],
    });
  });

  it('tells a deletion of the earlier version, though the phone never read its row', () => {
    const input = {
      root: 'tasks',
      method: 'DELETE',
      path: '/api/tasks/1',
      body: null,
      headers: {},
    };
    const refused = buildRefusal({
      request: HANDED_OVER,
      metadata: { ...METADATA, input },
      mutations: [],
    });
    expect(describeToldRefusal(refused, () => 'tasks')).toMatchObject({
      isDeletion: true,
      typedTexts: [],
    });
  });

  it('has no section for a request this version no longer knows', () => {
    expect(describeToldRefusal(buildRefusal(), undefined).root).toBe('');
    expect(describeToldRefusal(buildRefusal(), () => null).root).toBe('');
  });
});
