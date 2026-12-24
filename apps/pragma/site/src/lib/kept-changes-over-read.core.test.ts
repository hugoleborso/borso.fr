import { describe, expect, it } from 'vitest';
import { applyKeptChanges } from './kept-changes-over-read.core';
import { buildWaitingChange } from './outbox.core';

const FIRST = '00000000-0000-4000-8000-000000000001';
const SECOND = '00000000-0000-4000-8000-000000000002';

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
    ['one that names a pair', change('DELETE', `/api/transition-comments/${FIRST}/${SECOND}`)],
  ])('leaves the rows as they are for %s', (_case, waiting) => {
    expect(applyKeptChanges(answer, [waiting])).toEqual(answer);
  });

  it.each([null, 'text', [{ id: FIRST }], { ids: [null, 'a', FIRST] }])(
    'gives back an answer that lists no row, such as %o',
    (other) => {
      expect(applyKeptChanges(other, [change('DELETE', `/api/tasks/${FIRST}`)])).toEqual(other);
    },
  );
});
