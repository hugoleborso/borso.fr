import { describe, expect, it } from 'vitest';
import {
  addAnsweredStatement,
  addWork,
  type Answer,
  assertKeyTakenFirst,
  KeyTakenLastError,
  NOTHING_SENT,
  readAnswer,
  readStatement,
  type UniqueKeys,
} from './key-order.core';

const KEYS: UniqueKeys = new Map([
  ['receipt', [['id'], ['key']]],
  ['seat', [['game', 'place']]],
]);
const NOTHING: Answer = { rows: [], count: 0 };
const ONE_ROW: Answer = { rows: [['a row']], count: 1 };

type Sent = readonly [text: string, parameters: readonly unknown[], answer?: Answer];

const MISSED: Sent = ['select * from "receipt" where "receipt"."key" = $1', ['k'], NOTHING];
const WORK: Sent = ['insert into "bonus" ("id") values ($1)', ['b'], ONE_ROW];
const TAKEN: Sent = ['insert into "receipt" ("id", "key") values (default, $1)', ['k']];

function judge(...sent: readonly Sent[]): () => void {
  return () => {
    let order = NOTHING_SENT;
    for (const [text, parameters, answer = ONE_ROW] of sent) {
      const statement = readStatement(text, parameters);
      assertKeyTakenFirst(order, statement, KEYS);
      order = addAnsweredStatement(order, statement, answer, KEYS);
    }
  };
}

// @FollowsBlueprint test-pure-unit
describe('a statement read from its SQL', () => {
  it('pairs each inserted column with the parameters of its cell, row by row', () => {
    const { text, parameters } = {
      text: 'insert into "app"."seat" ("game", "place", "name") values ($1, coalesce($2, lower($3)), default), ($4, $5, now()) on conflict ("game") do update set "name" = $6',
      parameters: ['g', 1, 'X', 'h', ['a', 2], 'later'],
    };

    expect(readStatement(text, parameters)).toEqual({
      kind: 'insert',
      table: 'seat',
      canLoseItsKey: false,
      rows: [
        new Map([
          ['game', ['g']],
          ['place', ['1', 'X']],
          ['name', []],
        ]),
        new Map([
          ['game', ['h']],
          ['place', ['a', '2']],
          ['name', []],
        ]),
      ],
    });
  });

  it('lets each column of an insert that selects hold any parameter', () => {
    const text = 'INSERT INTO receipt (id, key) SELECT $1, $2';

    expect(readStatement(text, ['i', null])).toMatchObject({
      rows: [
        new Map([
          ['id', ['i']],
          ['key', ['i']],
        ]),
      ],
    });
  });

  it('reads a statement sent without parameters', () => {
    expect(readStatement('select * from "receipt"', undefined)).toMatchObject({ values: [] });
  });

  it('reads an insert that names no column as one row without a name', () => {
    expect(readStatement('insert into "receipt" default values', [])).toMatchObject({
      kind: 'insert',
      rows: [new Map([['', []]])],
    });
  });

  it.each([
    ['insert into "receipt" ("key") values ($1) on conflict do nothing returning "key"', true],
    [
      'insert into "receipt" ("key") values ($1)\non conflict ("key")\ndo nothing returning 1',
      true,
    ],
    ['insert into "receipt" ("key") values ($1) on conflict do nothing', false],
    ['insert into "receipt" ("key") values ($1) returning "key"', false],
  ])('tells whether %s can lose its key', (text, canLoseItsKey) => {
    expect(readStatement(text, ['k'])).toMatchObject({ canLoseItsKey });
  });

  it.each([
    ['update "session" set "name" = "session"."name" where "session"."id" = $1', true],
    ['update "session" set "name" = "name" where "id" = $1', true],
    ['update "session" set "name" = "session"."title" where "session"."id" = $1', false],
    ['update "session" set "name" = $1 where "session"."id" = $2', false],
    ['delete from "session" where "id" = $1', false],
  ])('tells whether %s keeps every value', (text, keepsEveryValue) => {
    expect(readStatement(text, ['s', 't'])).toMatchObject({
      kind: 'change',
      table: 'session',
      keepsEveryValue,
    });
  });

  it('reads a select that locks its rows, with each table it joins', () => {
    const text =
      'select * from "app"."receipt" inner join bonus on true where "key" = $1 for update';

    expect(readStatement(text, ['k'])).toEqual({
      kind: 'read',
      tables: ['receipt', 'bonus'],
      values: ['k'],
      asksForList: false,
    });
  });
});

describe('the answer of a statement', () => {
  it('reads the rows and the count postgres.js puts beside them', () => {
    expect(readAnswer(Object.assign([['k']], { count: 1 }))).toMatchObject({ count: 1 });
  });

  it('takes an answer that is no list for no row', () => {
    expect(readAnswer(undefined)).toEqual({ rows: [], count: 0 });
  });
});

describe('the order of a key and its work', () => {
  it('refuses the key inserted after the work, and names the table, the key and the work', () => {
    expect(judge(MISSED, WORK, TAKEN)).toThrow(KeyTakenLastError);
    expect(judge(MISSED, WORK, TAKEN)).toThrow(
      /^receipt \(key\) was asked for a key it did not hold, then bonus was written/u,
    );
  });

  it.each<[string, readonly Sent[]]>([
    ['no work came between', [MISSED, TAKEN]],
    ['the key was never looked for', [WORK, TAKEN]],
    ['the work came before the read', [WORK, MISSED, TAKEN]],
    ['the work wrote no row', [MISSED, [WORK[0], WORK[1], NOTHING], [MISSED[0], ['k']], TAKEN]],
    ['another key was looked for', [[MISSED[0], ['other'], NOTHING], WORK, TAKEN]],
    ['the work is in the table of the key', [MISSED, [TAKEN[0], ['x']], TAKEN]],
    [
      'the row was found',
      [[MISSED[0], MISSED[1], { rows: [{ key: 'k', note: null }], count: 1 }], WORK, TAKEN],
    ],
    [
      'the row between was only locked',
      [MISSED, ['update "session" set "name" = "session"."name" where "id" = $1', ['s']], TAKEN],
    ],
    [
      'the inserted row names no key',
      [MISSED, WORK, ['insert into "receipt" ("note") values ($1)', ['k']]],
    ],
    [
      'several rows were found',
      [[MISSED[0], ['k'], { rows: [['a'], ['b']], count: 2 }], WORK, TAKEN],
    ],
    ['the read asked for nothing', [['select * from "receipt"', [], NOTHING], WORK, TAKEN]],
  ])('accepts the key when %s', (_case, sent) => {
    expect(judge(...sent)).not.toThrow();
  });

  it.each<[string, Sent]>([
    ['counted no row', [MISSED[0], ['k'], { rows: [[0]], count: 1 }]],
    ['answered that none exists', [MISSED[0], ['k'], { rows: [{ exists: false }], count: 1 }]],
    ['gathered an empty list', [MISSED[0], ['k'], { rows: [[[]]], count: 1 }]],
    ['answered null', [MISSED[0], ['k'], { rows: [[null, undefined]], count: 1 }]],
    [
      'found another key of its list',
      ['select * from "receipt" where "key" in ($1, $2)', ['j', 'k'], { rows: [['j']], count: 1 }],
    ],
    ['updated no row', ['update "receipt" set "seen" = true where "key" = $1', ['k'], NOTHING]],
  ])('refuses the key when the read %s', (_case, read) => {
    expect(judge(read, WORK, TAKEN)).toThrow(KeyTakenLastError);
  });

  it('counts the work on a table the read joined, and the key of a joined row as taken first', () => {
    const joined: Sent = [
      'select * from "receipt" left join "seat" on true where "key" = $1 and "game" = $2 and "place" = $3',
      ['k', 'g', 1],
      NOTHING,
    ];
    const seated = 'insert into "seat" ("game", "place") values ($1, $2)';

    expect(judge(joined, [seated, ['g', 2]], TAKEN)).toThrow(/then seat was written/u);
    expect(judge(joined, [seated, ['g', 1]], WORK, TAKEN)).not.toThrow();
  });

  it('reads a cell of another type than text', () => {
    const counted: Sent = [MISSED[0], ['k'], { rows: [[0n, { note: 'held' }]], count: 1 }];

    expect(judge(counted, WORK, TAKEN)).not.toThrow();
  });

  it('accepts a key of the list that the read found', () => {
    const read: Sent = [
      'select * from "receipt" where "key" = any($1)',
      [['j', 'k']],
      { rows: [['k']], count: 1 },
    ];

    expect(judge(read, WORK, TAKEN)).not.toThrow();
  });

  it('asks for every column of a key of several', () => {
    const missed: Sent = ['select * from "seat" where "game" = $1', ['g'], NOTHING];
    const seated: Sent = ['insert into "seat" ("game", "place") values ($1, $2)', ['g', 1]];
    const missedBoth: Sent = [
      'select * from "seat" where "game" = $1 and "place" = $2',
      ['g', 1],
      NOTHING,
    ];

    expect(judge(missed, WORK, seated)).not.toThrow();
    expect(judge(missedBoth, WORK, seated)).toThrow(/^seat \(game, place\)/u);
  });

  it('takes each column of a table absent from the schema for a key', () => {
    const missed: Sent = ['select * from "notice" where "reference" = $1', ['r'], NOTHING];
    const taken: Sent = ['insert into "notice" ("note", "reference") values ($1, $2)', ['n', 'r']];

    expect(judge(missed, WORK, taken)).toThrow(/^notice \(reference\)/u);
  });

  it('counts no work once a key is held, and keeps the work done before it', () => {
    const held: Sent = [
      'insert into "batch" ("key") values ($1) on conflict do nothing returning "key"',
      ['b'],
    ];

    expect(judge(MISSED, held, WORK, TAKEN)).not.toThrow();
    expect(judge(MISSED, WORK, held, TAKEN)).toThrow(KeyTakenLastError);
    expect(judge(MISSED, [held[0], held[1], NOTHING], WORK, TAKEN)).toThrow(KeyTakenLastError);
  });

  it('names the first work done outside the database', () => {
    const missed = addAnsweredStatement(
      NOTHING_SENT,
      readStatement(MISSED[0], MISSED[1]),
      NOTHING,
      KEYS,
    );
    const order = addWork(addWork(missed, 'push'), 'ses');

    expect(() => {
      assertKeyTakenFirst(order, readStatement(TAKEN[0], TAKEN[1]), KEYS);
    }).toThrow(/then push was written/u);
  });
});
