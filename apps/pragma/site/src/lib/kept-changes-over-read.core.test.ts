import { describe, expect, it } from 'vitest';
import { applyKeptChanges, isReadingUnsentRow } from './kept-changes-over-read.core';
import { buildWaitingChange } from './outbox.core';

const FIRST = '00000000-0000-4000-8000-000000000001';
const SECOND = '00000000-0000-4000-8000-000000000002';
const THIRD = '00000000-0000-4000-8000-000000000003';

function change(method: string, path: string, body: string | null = null) {
  return buildWaitingChange(
    { root: 'tasks', method, path, body, headers: {} },
    { key: `${method} ${path}`, memberId: 'hugo', madeAt: 1, known: [], lastSequence: 0 },
  );
}

const answer = {
  tasks: [
    { id: FIRST, title: 'Strings', order: 1, dueDate: null, links: ['a'] },
    { id: SECOND, title: 'Van', order: 2, dueDate: null, links: [] },
  ],
  total: 2,
};

// @FollowsBlueprint test-pure-unit
describe('applyKeptChanges', () => {
  it('leaves out a row whose deletion waits', () => {
    const shown = applyKeptChanges(answer, [change('DELETE', `/api/tasks/${FIRST}?from=page`)]);
    expect(shown).toEqual({ tasks: [answer.tasks[1]], total: 2 });
  });

  it('shows the texts and the numbers of the changes that wait, the last one on top', () => {
    const shown = applyKeptChanges(answer, [
      change('PUT', `/api/tasks/${FIRST}`, '{"title":"New","order":4,"dueDate":"2026-12-24"}'),
      change('PATCH', `/api/tasks/${FIRST}`, '{"title":"Newest"}'),
    ]);
    expect(shown.tasks).toEqual([
      { id: FIRST, title: 'Newest', order: 4, dueDate: '2026-12-24', links: ['a'] },
      answer.tasks[1],
    ]);
  });

  it('keeps what the server says of a field it writes in a shape of its own, or that it does not give', () => {
    const body = '{"links":"b","title":["c"],"color":"red"}';
    expect(applyKeptChanges(answer, [change('PUT', `/api/tasks/${FIRST}`, body)])).toEqual(answer);
  });

  it.each([
    ['one that names no row', change('POST', '/api/tasks', `{"id":"${SECOND}","title":"New"}`)],
    ['one of what a row holds', change('PUT', `/api/setlists/${FIRST}/order`, '{"order":9}')],
    ['a deletion inside a row', change('DELETE', `/api/improvements/${FIRST}/vote`)],
    ['one row of a pair', change('DELETE', `/api/transition-comments/${FIRST}/${SECOND}`)],
  ])('leaves the rows as they are for %s', (_case, waiting) => {
    expect(applyKeptChanges(answer, [waiting])).toEqual(answer);
  });

  it('follows a change named by several identifiers, such as the gear of a session', () => {
    const gear = [
      { id: FIRST, sessionId: SECOND, label: 'Amp' },
      { id: THIRD, sessionId: SECOND, label: 'Cable' },
    ];
    const shown = applyKeptChanges({ gear }, [
      change('DELETE', `/api/gear-items/${SECOND}/${FIRST}`),
      change('PUT', `/api/gear-items/${SECOND}/${THIRD}`, '{"label":"Renamed"}'),
    ]);
    expect(shown.gear).toEqual([{ id: THIRD, sessionId: SECOND, label: 'Renamed' }]);
  });

  it('follows a note between two songs, which has an identifier of its own', () => {
    const comments = [
      { id: THIRD, songAId: FIRST, songBId: SECOND, comment: 'Old' },
      { id: FIRST, songAId: FIRST, songBId: THIRD, comment: 'Other pair' },
      { id: SECOND, songAId: SECOND, songBId: FIRST, comment: 'Way back' },
    ];
    const path = `/api/transition-comments/${FIRST}/${SECOND}`;
    const renamed = applyKeptChanges({ comments }, [change('PUT', path, '{"comment":"New"}')]);
    expect(renamed.comments).toEqual([{ ...comments[0], comment: 'New' }, ...comments.slice(1)]);
    expect(applyKeptChanges({ comments }, [change('DELETE', path)]).comments).toEqual(
      comments.slice(1),
    );
  });

  it('follows a change that names its row in its body, such as a score', () => {
    const defaults = [
      { memberId: FIRST, instrumentId: SECOND, score: 3 },
      { memberId: FIRST, instrumentId: THIRD, score: 4 },
    ];
    const body = JSON.stringify({ memberId: FIRST, instrumentId: SECOND, score: 9 });
    expect(
      applyKeptChanges({ defaults }, [change('PUT', '/api/mastery/defaults', body)]).defaults,
    ).toEqual([{ ...defaults[0], score: 9 }, defaults[1]]);
    expect(applyKeptChanges({ defaults }, [change('POST', '/api/mastery/defaults', body)])).toEqual(
      { defaults },
    );
  });

  it('never takes a word of a body for the name of a row', () => {
    const rows = [{ id: FIRST, status: 'todo', title: 'Strings' }];
    const body = '{"status":"todo","title":"Van"}';
    expect(applyKeptChanges(rows, [change('PUT', '/api/me/preferences', body)])).toEqual(rows);
    const named = JSON.stringify({ songId: FIRST, title: 'Van' });
    const inside = change('PUT', `/api/setlists/${SECOND}/template`, named);
    const songs = [{ songId: FIRST, title: 'Strings' }];
    expect(applyKeptChanges(songs, [inside])).toEqual(songs);
  });

  it('keeps a row that only points at the deleted one', () => {
    const tasks = [{ id: SECOND, songId: FIRST }];
    expect(applyKeptChanges(tasks, [change('DELETE', `/api/songs/${FIRST}`)])).toEqual(tasks);
  });

  it('follows a row in a bare list, whatever the shape of its identifier', () => {
    const passkeys = [{ id: 'a1' }, { id: 'b2' }];
    expect(applyKeptChanges(passkeys, [change('DELETE', '/api/me/passkeys/a1')])).toEqual([
      { id: 'b2' },
    ]);
  });

  it('follows a row inside a record, and the record itself', () => {
    const sketch = { id: FIRST, name: 'Old', lanes: [{ id: SECOND }, { id: THIRD }] };
    const shown = applyKeptChanges({ sketch }, [
      change('DELETE', `/api/sketches/${FIRST}/lanes/${SECOND}`),
      change('PUT', `/api/sketches/${FIRST}`, '{"name":"New"}'),
    ]);
    expect(shown).toEqual({ sketch: { id: FIRST, name: 'New', lanes: [{ id: THIRD }] } });
  });

  it.each([null, 'text', [{ title: 'a' }], { ids: [null, 'a', FIRST] }])(
    'gives back an answer that lists no row, such as %o',
    (other) => {
      expect(applyKeptChanges(other, [change('DELETE', `/api/tasks/${FIRST}`)])).toEqual(other);
    },
  );
});

describe('isReadingUnsentRow', () => {
  const creation = change('POST', '/api/songs', JSON.stringify({ id: FIRST, title: 'New' }));

  it('holds for a read of the row a creation that waits will make', () => {
    const other = change('DELETE', `/api/songs/${SECOND}`);
    expect(isReadingUnsentRow(['songs', 'preview', FIRST], [other, creation])).toBe(true);
  });

  it.each([
    ['a list', ['songs', 'list'], [creation]],
    ['another row', ['songs', 'preview', SECOND], [creation]],
    ['a row that exists', ['songs', FIRST], [change('PUT', `/api/songs/${FIRST}`, '{}')]],
    ['a key that holds nothing', ['songs', null], [change('DELETE', `/api/songs/${FIRST}`)]],
  ])('does not hold for %s', (_case, queryKey, waiting) => {
    expect(isReadingUnsentRow(queryKey, waiting)).toBe(false);
  });
});
