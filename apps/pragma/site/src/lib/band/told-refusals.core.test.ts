import { describe, expect, it } from 'vitest';
import { HANDED_OVER } from './earlier-change.core';
import { buildRefusedChange, CHANGE_METADATA } from './refused-changes.test-utils';
import type { RefusedChange } from './refused-changes.core';
import {
  describeToldRefusal,
  findDeletion,
  planSendAgain,
  sortTold,
  type WrittenRoot,
} from './told-refusals.core';

function tell(refused: RefusedChange, written: WrittenRoot) {
  return describeToldRefusal(refused, { written, deletedThing: null });
}

// @FollowsBlueprint test-pure-unit
describe('describeToldRefusal', () => {
  it('tells the words typed in the fields that changed, and what the server said', () => {
    expect(tell(buildRefusedChange(), 'songs')).toEqual({
      key: 'key-1',
      refusedAt: 2,
      deleted: null,
      name: null,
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
    const [update] = buildRefusedChange().mutations;
    if (update === undefined) throw new Error('the refusal holds no row');
    const created = { title: 'So What', createdAt: '2026-12-25', updatedAt: '2026-12-25' };
    const refused = buildRefusedChange({
      mutations: [{ ...update, type: 'insert', changes: created }],
    });
    expect(tell(refused, 'songs')).toMatchObject({
      createdId: 'song-1',
      typedTexts: ['So What'],
    });
  });

  it('tells a deletion, and lets a change answered 500 leave again', () => {
    const [update] = buildRefusedChange().mutations;
    if (update === undefined) throw new Error('the refusal holds no row');
    const refused = buildRefusedChange({
      mutations: [{ ...update, type: 'delete', changes: {} }],
      status: 500,
    });
    expect(tell(refused, 'songs')).toMatchObject({
      isDeletion: true,
      canSendAgain: true,
      typedTexts: [],
    });
  });

  it('reads what a request asked apart from its rows, before the rows', () => {
    const refused = buildRefusedChange({ metadata: { ...CHANGE_METADATA, input: { score: 7 } } });
    expect(tell(refused, 'mastery')).toMatchObject({
      typedTexts: [],
      typedNumbers: [{ name: 'score', values: [7] }],
    });
  });

  it.each([[null], [{ seen: { title: 'Naima' } }]])(
    'reads the rows of a request that asked nothing apart from them, as with %o',
    (input) => {
      const refused = buildRefusedChange({ metadata: { ...CHANGE_METADATA, input } });
      expect(tell(refused, 'songs').typedTexts).toEqual(['So What']);
    },
  );

  it('tells no word of a refusal that holds neither a row nor anything asked apart', () => {
    expect(tell(buildRefusedChange({ mutations: [] }), 'songs')).toMatchObject({
      typedTexts: [],
      typedNumbers: [],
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
    const refused = buildRefusedChange({
      request: HANDED_OVER,
      metadata: { ...CHANGE_METADATA, input },
      mutations: [],
    });
    expect(tell(refused, () => 'tasks')).toMatchObject({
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
    const refused = buildRefusedChange({
      request: HANDED_OVER,
      metadata: { ...CHANGE_METADATA, input },
      mutations: [],
    });
    expect(tell(refused, () => 'tasks')).toMatchObject({
      isDeletion: true,
      typedTexts: [],
    });
  });

  it('has no section for a request this version no longer knows', () => {
    expect(tell(buildRefusedChange(), undefined).root).toBe('');
    expect(tell(buildRefusedChange(), () => null).root).toBe('');
  });
  it('names the thing that was deleted and its section, and never offers to send again', () => {
    const deletedThing = { collection: 'setlistEntries', key: 'entry-1', name: 'Creep' } as const;
    const context = { written: 'songs', deletedThing } as const;
    expect(describeToldRefusal(buildRefusedChange({ status: 500 }), context)).toMatchObject({
      deleted: { name: 'Creep' },
      root: 'setlists',
      canSendAgain: false,
      typedTexts: ['So What'],
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('findDeletion', () => {
  const deletedThing = { collection: 'songs', key: 'song-1', name: 'Naima' } as const;
  const tellDeleted = (key: string) =>
    describeToldRefusal(buildRefusedChange({ key }), { written: 'songs', deletedThing });

  it('finds the refusal shown on a deleted thing by its own key', () => {
    const [other, shown] = [tellDeleted('key-1'), tellDeleted('key-2')];
    expect(findDeletion([other, shown], 'key-2')).toBe(shown);
    expect(findDeletion([other, shown], 'key-3')).toBeNull();
  });

  it('finds nothing for a refusal whose thing is still there', () => {
    expect(findDeletion([tell(buildRefusedChange(), 'songs')], 'key-1')).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('sortTold', () => {
  it('tells the oldest refusal first', () => {
    const [late, early] = [5, 3].map((refusedAt) =>
      tell(buildRefusedChange({ refusedAt }), 'songs'),
    );
    if (late === undefined || early === undefined) throw new Error('nothing was told');
    expect(sortTold([late, early])).toEqual([early, late]);
  });
});

// @FollowsBlueprint test-pure-unit
describe('planSendAgain', () => {
  it('keeps the key of a change that may have been applied, and gives any other a new one', () => {
    expect(planSendAgain(buildRefusedChange({ status: 500 }), 'new').key).toBe('key-1');
    expect(planSendAgain(buildRefusedChange({ status: 409 }), 'new').key).toBe('new');
  });

  it('shows the rows of a change, unless it holds none or the earlier version left it', () => {
    const handedOver = buildRefusedChange({ request: HANDED_OVER });
    expect(planSendAgain(buildRefusedChange(), 'new').hasRowsToShow).toBe(true);
    expect(planSendAgain(buildRefusedChange({ mutations: [] }), 'new').hasRowsToShow).toBe(false);
    expect(planSendAgain(handedOver, 'new').hasRowsToShow).toBe(false);
  });
});
