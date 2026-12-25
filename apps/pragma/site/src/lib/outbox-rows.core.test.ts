import { describe, expect, it } from 'vitest';
import type { KeptChange } from './outbox.core';
import {
  hasLaterChange,
  isOvertakenBy,
  selectNextChange,
  selectReplacedRefusals,
  selectSentAgain,
  selectWithdrawals,
  toDeparture,
  withDeparture,
} from './outbox-rows.core';
import { buildKeptChange } from './outbox.test-utils';

function selectNext(changes: readonly KeptChange[], root: string) {
  return selectNextChange(changes, 'member-1', root);
}

// @FollowsBlueprint test-pure-unit
describe('hasLaterChange', () => {
  it('finds a change made after this one under the same root', () => {
    const change = buildKeptChange({ sequence: 2 });
    const later = buildKeptChange({ key: 'b', sequence: 3 });
    expect(hasLaterChange([change, later], change)).toBe(true);
    expect(hasLaterChange([change, { ...later, root: 'songs' }], change)).toBe(false);
    expect(hasLaterChange([change, { ...later, sequence: 1 }], change)).toBe(false);
  });
});

describe('selectNextChange', () => {
  const creation = buildKeptChange({
    key: 'song',
    root: 'songs',
    method: 'POST',
    path: '/api/songs',
    body: '{"id":"song-9","title":"New"}',
    sequence: 1,
  });
  const append = buildKeptChange({
    key: 'append',
    root: 'setlists',
    method: 'POST',
    path: '/api/setlists/a/entries/batch',
    body: '{"songIds":["song-9"]}',
    sequence: 2,
  });

  it('answers the oldest change of the root', () => {
    expect(selectNext([creation, append], 'songs')).toEqual({
      kind: 'next',
      change: creation,
    });
    expect(selectNext([creation], 'tasks')).toEqual({ kind: 'none' });
  });

  it('holds a change that names a row another root has not created yet', () => {
    expect(selectNext([creation, append], 'setlists')).toEqual({ kind: 'blocked' });
    const byPath = { ...append, path: '/api/setlists/song-9', body: null };
    expect(selectNext([creation, byPath], 'setlists')).toEqual({ kind: 'blocked' });
  });

  it('holds nothing when the other change is later, creates no row or names another one', () => {
    const next = { kind: 'next', change: append };
    expect(selectNext([append, { ...creation, sequence: 3 }], 'setlists')).toEqual(next);
    expect(selectNext([{ ...creation, method: 'PUT' }, append], 'setlists')).toEqual(next);
    const clearing = { ...append, body: '{"note":null}' };
    expect(selectNext([{ ...creation, method: 'PUT' }, clearing], 'setlists')).toEqual({
      kind: 'next',
      change: clearing,
    });
    const other = { ...creation, body: '{"id":"song-1"}' };
    expect(selectNext([other, append], 'setlists')).toEqual(next);
    expect(selectNext([{ ...creation, body: 'no json' }, append], 'setlists')).toEqual(next);
    expect(selectNext([{ ...creation, body: null }, append], 'setlists')).toEqual(next);
    const emptied = { ...append, method: 'DELETE', body: null };
    expect(selectNext([creation, emptied], 'setlists')).toEqual({
      kind: 'next',
      change: emptied,
    });
    expect(selectNext([{ ...creation, body: '{"id":" "}' }, append], 'setlists')).toEqual(next);
  });

  it('never holds a change behind the creation that leaves in the same lane', () => {
    const edit = { ...append, root: 'songs' };
    expect(selectNext([edit, creation], 'songs')).toEqual({ kind: 'next', change: edit });
    expect(selectNext([creation, edit], 'songs')).toEqual({
      kind: 'next',
      change: creation,
    });
  });
});

const readId = (digit: number): string => `${String(digit).repeat(8)}-0000-4000-8000-000000000000`;
const [ONE, TWO, THREE] = [readId(1), readId(2), readId(3)];

describe('a change set aside', () => {
  const isHolding = (aside: Partial<KeptChange>, later: Partial<KeptChange>): boolean => {
    const refused = buildKeptChange({
      key: 'aside',
      body: null,
      state: 'refused',
      canSendAgain: true,
      ...aside,
    });
    const change = buildKeptChange({ sequence: 2, body: null, ...later });
    return selectNextChange([refused, change], 'member-1', change.root).kind === 'blocked';
  };

  it.each<[string, Partial<KeptChange>]>([
    ['removed', { method: 'DELETE', path: `/api/setlists/${TWO}/entries/${ONE}` }],
    ['created', { method: 'POST', path: `/api/setlists/${TWO}/breaks`, body: `{"id":"${ONE}"}` }],
  ])('lets a song come back after a row %s by a change set aside', (_name, aside) => {
    const body = `{"id":"${THREE}","precedingIds":["${ONE}"]}`;
    const path = `/api/setlists/${TWO}/entries`;
    const comeback = { root: 'setlists', method: 'POST', path, body };

    expect(isHolding({ root: 'setlists', ...aside }, comeback)).toBe(false);
  });

  it('does not take the removal of a row for overtaken by a song that came back after it', () => {
    const removal = buildKeptChange({
      method: 'DELETE',
      path: `/api/setlists/${TWO}/entries/${ONE}`,
      body: null,
    });
    const comeback = buildKeptChange({
      sequence: 2,
      method: 'POST',
      path: `/api/setlists/${TWO}/entries`,
      body: `{"id":"${THREE}","precedingIds":["${ONE}"]}`,
    });

    expect(isOvertakenBy(removal, toDeparture(comeback))).toBe(false);
  });

  it.each<[string, Partial<KeptChange>, Partial<KeptChange>]>([
    ['the same row', { path: `/api/tasks/${ONE}` }, { path: `/api/tasks/${ONE}?from=list` }],
    [
      'a row reached by another path',
      { root: 'setlists', path: `/api/setlists/${ONE}/vote-status` },
      { root: 'setlists', path: `/api/setlists/${ONE}` },
    ],
    [
      'the row it creates',
      { root: 'songs', method: 'POST', path: '/api/songs', body: `{"id":"${ONE}"}` },
      { root: 'songs', path: `/api/songs/${ONE}` },
    ],
    [
      'a change of another root that names the row it creates',
      { root: 'songs', method: 'POST', path: '/api/songs', body: `{"id":"${ONE}"}` },
      { root: 'setlists', path: `/api/setlists/${TWO}/entries/batch`, body: `["${ONE}"]` },
    ],
    [
      'an order that lists its row',
      { root: 'setlists', path: `/api/setlists/${TWO}/entries/${ONE}` },
      { root: 'setlists', path: `/api/setlists/${TWO}/reorder`, body: `["${THREE}","${ONE}"]` },
    ],
    [
      'a row its own order lists',
      { root: 'setlists', path: `/api/setlists/${TWO}/reorder`, body: `["${THREE}","${ONE}"]` },
      { root: 'setlists', path: `/api/setlists/${TWO}/entries/${ONE}` },
    ],
    ['the same pair', { path: `/api/tasks/${ONE}/${TWO}` }, { path: `/api/tasks/${ONE}/${TWO}` }],
    ['the one row of a path', { path: '/api/me/contact' }, { path: '/api/me/contact' }],
    [
      'the row a body names, with an identifier more',
      { path: '/api/tasks/order', body: `["${ONE}","${TWO}"]` },
      { path: '/api/tasks/order', body: `["${TWO}","${THREE}","${ONE}"]` },
    ],
    [
      'the row a body names, with an identifier less',
      { path: '/api/tasks/order', body: `["${ONE}","${TWO}"]` },
      { path: '/api/tasks/order', body: `["${TWO}"]` },
    ],
    [
      'the row a body names, with its fields in another order',
      { path: '/api/tasks/defaults', body: `{"memberId":"${ONE}","instrumentId":"${TWO}"}` },
      { path: '/api/tasks/defaults', body: `{"instrumentId":"${TWO}","memberId":"${ONE}"}` },
    ],
  ])('holds back %s', (_case, aside, later) => {
    expect(isHolding(aside, later)).toBe(true);
  });

  it.each<[string, Partial<KeptChange>, Partial<KeptChange>]>([
    ['another row', { path: `/api/tasks/${ONE}` }, { path: `/api/tasks/${TWO}` }],
    [
      'the same row under another root',
      { path: `/api/tasks/${ONE}` },
      { root: 'songs', path: `/api/songs/${ONE}` },
    ],
    [
      'a row below its own',
      { root: 'setlists', path: `/api/setlists/${ONE}`, body: '{"name":"Gala"}' },
      { root: 'setlists', path: `/api/setlists/${ONE}/entries/${TWO}`, body: '{"energy":3}' },
    ],
    [
      'the row it adds another one to',
      {
        root: 'setlists',
        method: 'POST',
        path: `/api/setlists/${ONE}/entries`,
        body: `{"id":"${TWO}"}`,
      },
      { root: 'setlists', path: `/api/setlists/${ONE}`, body: '{"name":"Gala"}' },
    ],
    [
      'another pair that shares one half',
      { path: `/api/tasks/${ONE}/${TWO}` },
      { path: `/api/tasks/${THREE}/${TWO}` },
    ],
    [
      'another row a body names',
      { path: '/api/tasks/defaults', body: `["${ONE}","${TWO}"]` },
      { path: '/api/tasks/defaults', body: `["${ONE}","${THREE}"]` },
    ],
    ['another path without a row', { path: '/api/me/contact' }, { path: '/api/me/colour' }],
    [
      'a row, when its own path and body name none',
      { path: '/api/tasks/order' },
      { path: `/api/tasks/${ONE}` },
    ],
    [
      'a path without a row, when its own row is not in the body',
      { path: `/api/tasks/${ONE}` },
      { path: '/api/tasks/order' },
    ],
  ])('lets %s go on', (_case, aside, later) => {
    expect(isHolding(aside, later)).toBe(false);
  });

  it('holds nothing when the server refused it for good, or for another member', () => {
    const path = `/api/tasks/${ONE}`;
    expect(isHolding({ path, canSendAgain: false }, { path })).toBe(false);
    expect(isHolding({ path, memberId: 'member-2' }, { path })).toBe(false);
  });

  it('holds what depends on a change that waits behind it, and nothing made before it', () => {
    const path = `/api/tasks/${ONE}`;
    const aside = buildKeptChange({ key: 'a', path, state: 'refused', canSendAgain: true });
    const order = buildKeptChange({
      key: 'b',
      path: '/api/tasks/order',
      body: `["${ONE}","${TWO}"]`,
    });
    const other = buildKeptChange({ key: 'c', path: `/api/tasks/${TWO}` });
    expect(selectNextChange([aside, order, other], 'member-1', 'tasks').kind).toBe('blocked');
    const elsewhere = buildKeptChange({ key: 'd', root: 'songs' });
    expect(selectNextChange([aside, order, elsewhere], 'member-1', 'tasks').kind).toBe('blocked');
    expect(selectNextChange([aside, elsewhere], 'member-1', 'tasks').kind).toBe('none');
    expect(selectNextChange([order, aside, other], 'member-1', 'tasks')).toEqual({
      kind: 'next',
      change: order,
    });
    const refusedOrder = { ...order, state: 'refused' as const };
    expect(selectNextChange([aside, refusedOrder, other], 'member-1', 'tasks')).toEqual({
      kind: 'next',
      change: other,
    });
  });
});

describe('selectWithdrawals', () => {
  const NOW = 15 * 86_400_000;
  const older = buildKeptChange({ path: `/api/tasks/${ONE}`, sequence: 1, madeAt: NOW });
  const newer = buildKeptChange({ key: 'newer', path: `/api/tasks/${ONE}`, sequence: 2 });
  const withdraw = (departure: Partial<KeptChange>) =>
    selectWithdrawals([older], [toDeparture({ ...newer, ...departure })], NOW);

  it('withdraws a change when a newer one of its row left, and lets the member send it again', () => {
    expect(withdraw({})).toEqual([{ change: older, canSendAgain: true }]);
  });

  it.each<[string, Partial<KeptChange>]>([
    ['another row', { path: `/api/tasks/${TWO}` }],
    ['another member', { memberId: 'member-2' }],
    ['an older change', { sequence: 0 }],
  ])('keeps a change after the departure of %s', (_case, departure) => {
    expect(withdraw(departure)).toEqual([]);
  });

  it('withdraws nothing when nothing left, and looks through all that left', () => {
    expect(selectWithdrawals([older], [], NOW)).toEqual([]);
    const elsewhere = toDeparture({ ...newer, path: `/api/tasks/${TWO}` });
    expect(selectWithdrawals([older], [elsewhere, toDeparture(newer)], NOW)).toHaveLength(1);
  });

  it('never withdraws a change for its own departure', () => {
    expect(selectWithdrawals([older], [toDeparture(older)], NOW)).toEqual([]);
  });

  it('withdraws for good a change older than fourteen days, whatever left', () => {
    const expired = { ...older, madeAt: 0 };
    expect(selectWithdrawals([expired], [toDeparture(newer)], NOW)).toEqual([
      { change: expired, canSendAgain: false },
    ]);
  });
});

describe('toDeparture', () => {
  it('keeps the identifiers of a change, and neither its words nor its headers', () => {
    const creation = buildKeptChange({
      method: 'POST',
      path: '/api/tasks',
      body: `{"id":"${ONE}","title":"secret","songId":"${TWO}"}`,
    });
    const departure = toDeparture(creation);
    expect(departure).toEqual({
      ...creation,
      headers: {},
      body: JSON.stringify({ id: ONE, named: [ONE, TWO] }),
    });
  });
});

const category = (name: string, over: Partial<KeptChange> = {}): KeptChange =>
  buildKeptChange({
    path: '/api/notifications/preferences',
    body: JSON.stringify({ enabled: true, category: name }),
    ...over,
  });

describe('toDeparture of a row named in the body', () => {
  it('withdraws an older change of that row only, and never keeps the answer of the server', () => {
    const left = toDeparture(category('takes', { key: 'left', sequence: 2, refusedWith: 'no' }));
    expect(left.refusedWith).toBeUndefined();
    expect(selectWithdrawals([category('takes')], [left], 0)).toHaveLength(1);
    expect(selectWithdrawals([category('songs')], [left], 0)).toEqual([]);
  });

  it('knows the row whatever the order of its fields', () => {
    const refused = buildKeptChange({
      path: '/api/mastery/defaults',
      body: JSON.stringify({ memberId: ONE, instrumentId: TWO, score: 3 }),
      state: 'refused',
    });
    const accepted = buildKeptChange({
      key: 'later',
      sequence: 2,
      path: '/api/mastery/defaults',
      body: JSON.stringify({ score: 4, instrumentId: TWO, memberId: ONE }),
    });
    expect(selectReplacedRefusals([refused], accepted)).toEqual([refused]);
  });
});

const edit = (status: string, over: Partial<KeptChange>): KeptChange =>
  buildKeptChange({ path: `/api/tasks/${ONE}`, body: JSON.stringify({ status }), ...over });

describe('the refusal of an edit whose path names the row', () => {
  it('goes once the row is saved, with another choice in it', () => {
    const refused = edit('todo', { state: 'refused' });
    const accepted = edit('done', { key: 'later', sequence: 2 });
    expect(selectReplacedRefusals([refused], accepted)).toEqual([refused]);
  });
});

describe('the refusal of a creation', () => {
  it('goes once the same creation goes through, whatever was picked or left out in between', () => {
    const creation = { method: 'POST', path: '/api/tasks' };
    const refused = buildKeptChange({
      ...creation,
      body: JSON.stringify({ id: 'task-1', status: 'todo', dueDate: '2026-12-24' }),
      state: 'refused',
    });
    const accepted = buildKeptChange({
      ...creation,
      key: 'later',
      sequence: 2,
      body: JSON.stringify({ id: 'task-1', status: 'done' }),
    });
    expect(selectReplacedRefusals([refused], accepted)).toEqual([refused]);
  });
});

describe('the refusal of a change made another way since', () => {
  const TASK = `/api/tasks/${ONE}`;
  const CELL = `/api/mastery/defaults/${ONE}/${TWO}`;
  const VOTE = `/api/improvements/${ONE}/vote`;
  const SCORES = '/api/mastery/defaults';
  const LINKS = `/api/setlists/${ONE}/sessions`;
  const MUTED = '/api/notifications/preferences';
  const NOTE = `/api/transition-comments/${ONE}/${TWO}`;
  const REVERSED_NOTE = `/api/transition-comments/${TWO}/${ONE}`;
  const CLIP = `/api/sketches/${ONE}/clips/${TWO}`;
  const score = JSON.stringify({ instrumentId: TWO, memberId: ONE, score: 5 });
  const link = JSON.stringify({ sessionId: TWO });
  const muted = (category: string, over: object) => JSON.stringify({ category, ...over });
  type Sending = readonly [method: string, path: string, body: string | null];
  const isForgotten = (refused: Sending, accepted: Sending): boolean => {
    const [change, later] = [refused, accepted].map(([method, path, body], index) =>
      buildKeptChange({
        key: String(index),
        sequence: index + 1,
        state: index === 0 ? 'refused' : 'waiting',
        method,
        path,
        body,
      }),
    );
    if (change === undefined || later === undefined) throw new Error('two changes expected');
    return selectReplacedRefusals([change], later).length === 1;
  };

  it.each<[string, Sending, Sending]>([
    [
      'its row is saved from the sheet, with the same field among others',
      ['PUT', TASK, '{"status":"done"}'],
      ['PUT', TASK, '{"title":"Buy strings","status":"done"}'],
    ],
    [
      'the list a row holds is saved with other rows in it',
      ['PUT', `/api/members/${ONE}/instruments`, JSON.stringify({ instrumentIds: [ONE] })],
      ['PUT', `/api/members/${ONE}/instruments`, JSON.stringify({ instrumentIds: [TWO] })],
    ],
    ['its row is deleted', ['PUT', TASK, '{"title":"New"}'], ['DELETE', TASK, null]],
    [
      'the row that holds its own is deleted',
      ['PUT', `/api/setlists/${ONE}/entries/${TWO}`, '{"energy":3}'],
      ['DELETE', `/api/setlists/${ONE}`, null],
    ],
    [
      'the composition that holds a clip is deleted',
      ['PATCH', CLIP, JSON.stringify({ laneId: TWO, offsetSeconds: 4 })],
      ['DELETE', `/api/compositions/${ONE}`, null],
    ],
    [
      'the session that holds an item of gear is deleted',
      ['PUT', `/api/gear-items/${ONE}/${TWO}`, '{"label":"Amp"}'],
      ['DELETE', `/api/sessions/${ONE}`, null],
    ],
    [
      'the member a score is about is deleted',
      ['PUT', SCORES, score],
      ['DELETE', `/api/members/${ONE}`, null],
    ],
    [
      'the same transition note is written again',
      ['PUT', NOTE, '{"comment":"capo off"}'],
      ['PUT', NOTE, '{"comment":"tune down"}'],
    ],
    ['a score is typed over a refused clearing', ['DELETE', CELL, null], ['PUT', SCORES, score]],
    ['a refused score is cleared', ['PUT', SCORES, score], ['DELETE', CELL, null]],
    ['a vote is cast after a refused withdrawal', ['DELETE', VOTE, null], ['PUT', VOTE, null]],
    ['a refused vote is withdrawn', ['PUT', VOTE, null], ['DELETE', VOTE, null]],
    ['a refused link is removed', ['POST', LINKS, link], ['DELETE', `${LINKS}/${TWO}`, null]],
    [
      'a refused creation is deleted',
      ['POST', '/api/tasks', JSON.stringify({ id: TWO, assigneeId: ONE })],
      ['DELETE', TASK.replace(ONE, TWO), null],
    ],
    [
      'the same named choice is saved with more fields',
      ['PUT', MUTED, muted('takes', { enabled: true })],
      ['PUT', MUTED, muted('takes', { enabled: true, isLoud: true })],
    ],
  ])('goes once %s', (_case, refused, accepted) => {
    expect(isForgotten(refused, accepted)).toBe(true);
  });

  it.each<[string, Sending, Sending]>([
    [
      'the accepted change leaves one of its fields out',
      ['PUT', TASK, '{"title":"New","status":"done"}'],
      ['PUT', TASK, '{"status":"done"}'],
    ],
    [
      'the row it wanted to delete is edited instead',
      ['DELETE', TASK, null],
      ['PUT', TASK, '{"title":"New"}'],
    ],
    [
      'another row is saved with the same field and more',
      ['PUT', TASK, '{"status":"done"}'],
      ['PUT', `/api/tasks/${TWO}`, '{"title":"Buy strings","status":"done"}'],
    ],
    [
      'another row is deleted',
      ['PUT', TASK, '{"title":"New"}'],
      ['DELETE', TASK.replace(ONE, TWO), null],
    ],
    [
      'the note of the same two songs the other way round is saved',
      ['PUT', NOTE, '{"comment":"capo off"}'],
      ['PUT', REVERSED_NOTE, '{"comment":"tune down"}'],
    ],
    [
      'the note of the same two songs the other way round is deleted',
      ['PUT', NOTE, '{"comment":"capo off"}'],
      ['DELETE', REVERSED_NOTE, null],
    ],
    [
      'the row it belongs to is only taken out of another one',
      ['PUT', TASK, '{"title":"New"}'],
      ['DELETE', `/api/setlists/${TWO}/sessions/${ONE}`, null],
    ],
    [
      'a row its body only mentions is deleted',
      ['PUT', TASK, JSON.stringify({ title: 'New', assigneeId: TWO })],
      ['DELETE', `/api/members/${TWO}`, null],
    ],
    [
      'a row its creation only mentions is deleted',
      ['POST', '/api/tasks', JSON.stringify({ title: 'New', assigneeId: TWO })],
      ['DELETE', `/api/members/${TWO}`, null],
    ],
    [
      'only its vote is withdrawn',
      ['PUT', VOTE.replace('/vote', ''), '{"title":"N"}'],
      ['DELETE', VOTE, null],
    ],
    [
      'another comment without an identifier is posted',
      ['POST', `/api/takes/${ONE}/comments`, '{"text":"One"}'],
      ['POST', `/api/takes/${ONE}/comments`, '{"text":"Two","atSeconds":3}'],
    ],
    [
      'another named choice is saved with more fields',
      ['PUT', MUTED, muted('takes', { enabled: true })],
      ['PUT', MUTED, muted('songs', { enabled: true, isLoud: true })],
    ],
  ])('stays when %s', (_case, refused, accepted) => {
    expect(isForgotten(refused, accepted)).toBe(false);
  });
});

describe('selectSentAgain', () => {
  const refused = buildKeptChange({ state: 'refused' });
  const sent = buildKeptChange({ key: 'again', sequence: 2 });

  it('names the refusal of the very same change', () => {
    expect(selectSentAgain([refused, sent], sent)).toEqual([refused]);
  });

  it.each<[string, Partial<KeptChange>]>([
    ['one that waits', { state: 'waiting' }],
    ['one set aside, which the new one waits behind', { canSendAgain: true }],
    ['another member', { memberId: 'member-2' }],
    ['another method', { method: 'PATCH' }],
    ['another row', { path: '/api/tasks/task-2' }],
    ['other words', { body: '{"title":"Better"}' }],
  ])('leaves %s', (_case, over) => {
    expect(selectSentAgain([{ ...refused, ...over }], sent)).toEqual([]);
  });
});

describe('withDeparture', () => {
  const PATH = `/api/tasks/${ONE}`;
  const first = buildKeptChange({ key: 'first', path: PATH, sequence: 1 });
  const second = buildKeptChange({ key: 'second', path: PATH, sequence: 2 });
  const listKeys = (changes: readonly KeptChange[]) =>
    changes
      .reduce<readonly KeptChange[]>((departures, change) => withDeparture(departures, change), [])
      .map(({ key }) => key);

  it('keeps the newest change of a row, in whatever order they left', () => {
    expect(listKeys([first, second])).toEqual(['second']);
    expect(listKeys([second, first])).toEqual(['second']);
  });

  it('keeps one note for an order that names the same rows in another order', () => {
    const order = { path: '/api/tasks/order', body: JSON.stringify([ONE, TWO]) };
    const reversed = { ...order, body: JSON.stringify([TWO, ONE]) };
    expect(
      listKeys([
        { ...first, ...order },
        { ...second, ...reversed },
      ]),
    ).toEqual(['second']);
  });

  it.each<[string, Partial<KeptChange>]>([
    ['another member', { memberId: 'member-2' }],
    ['another row', { path: `/api/tasks/${TWO}` }],
    ['a body that names other rows', { body: `{"songId":"${TWO}"}` }],
  ])('keeps the note of %s too', (_case, other) => {
    expect(listKeys([first, { ...second, ...other }])).toEqual(['first', 'second']);
  });
});

function buildCreation(key: string, sequence: number, body: object): KeptChange {
  return buildKeptChange({
    key,
    sequence,
    method: 'POST',
    path: '/api/tasks',
    state: key === 'old' ? 'refused' : 'waiting',
    body: JSON.stringify(body),
  });
}

describe('selectReplacedRefusals', () => {
  const refusal = buildKeptChange({ state: 'refused' });
  const accepted = buildKeptChange({ key: 'later', sequence: 2, body: '{"title":"Better"}' });

  it('names the refusal of the same fields of the same row, once a later change went through', () => {
    expect(selectReplacedRefusals([refusal, accepted], accepted)).toEqual([refusal]);
  });

  it.each([
    ['another row', { path: '/api/tasks/task-2' }],
    ['another method', { method: 'POST' }],
    ['other fields', { body: '{"notes":"Better"}' }],
    ['another member', { memberId: 'member-2' }],
    ['an older change', { sequence: 0 }],
  ])('keeps it for %s', (_case, over) => {
    expect(selectReplacedRefusals([refusal], { ...accepted, ...over })).toEqual([]);
  });

  it('never names the change itself', () => {
    expect(selectReplacedRefusals([refusal], refusal)).toEqual([]);
  });

  it('never names a change that waits', () => {
    expect(selectReplacedRefusals([buildKeptChange()], accepted)).toEqual([]);
  });

  it('does not take a number for the id of a creation', () => {
    const old = buildCreation('old', 1, { id: 7, title: 'x' });
    expect(selectReplacedRefusals([old], buildCreation('new', 2, { id: 7, title: 'y' }))).toEqual(
      [],
    );
  });

  it('knows a creation by its id, and by its whole body when it has none', () => {
    const old = buildCreation('old', 1, { id: 'a', title: 'x' });
    expect(selectReplacedRefusals([old], buildCreation('new', 2, { id: 'a', title: 'y' }))).toEqual(
      [old],
    );
    expect(selectReplacedRefusals([old], buildCreation('new', 2, { id: 'b', title: 'x' }))).toEqual(
      [],
    );
    const nameless = buildCreation('old', 1, { title: 'x' });
    expect(selectReplacedRefusals([nameless], buildCreation('new', 2, { title: 'y' }))).toEqual([]);
    expect(selectReplacedRefusals([nameless], buildCreation('new', 2, { title: 'x' }))).toEqual([
      nameless,
    ]);
  });
});
