import { TypeFlags } from 'typescript/unstable/sync';
import { describe, expect, it } from 'vitest';
import {
  composeAnswerShapes,
  type DeclaredType,
  isAnswerChecked,
  selectTypeKind,
} from './declared-answer.core';

const PLAIN = { partFlags: [], isUnion: false, isList: false, isIndexed: false };

// @FollowsBlueprint test-pure-unit
describe('selectTypeKind', () => {
  it.each([
    ['string', 'a text built from others', { flags: TypeFlags.TemplateLiteral }],
    ['number', 'a number', { flags: TypeFlags.Number }],
    ['null', 'null', { flags: TypeFlags.Null }],
    ['boolean', 'a boolean, which is a choice of two', { flags: TypeFlags.Boolean, isUnion: true }],
    [
      'string',
      'a text with a brand',
      { flags: TypeFlags.Intersection, partFlags: [TypeFlags.Object, TypeFlags.String] },
    ],
    [
      'fields',
      'two records joined',
      { flags: TypeFlags.Intersection, partFlags: [TypeFlags.Object] },
    ],
    ['choice', 'a choice', { flags: TypeFlags.Union, isUnion: true }],
    ['not-sent', 'undefined', { flags: TypeFlags.Undefined }],
    ['not-sent', 'never', { flags: TypeFlags.Never }],
    ['any', 'an unknown value', { flags: TypeFlags.Unknown }],
    ['list', 'a list', { flags: TypeFlags.Object, isList: true, isIndexed: true }],
    ['record', 'a record of any key', { flags: TypeFlags.Object, isIndexed: true }],
    ['fields', 'a record of written keys', { flags: TypeFlags.Object }],
  ])('reads as %s %s', (kind, _type, facts) => {
    expect(selectTypeKind({ ...PLAIN, ...facts })).toBe(kind);
  });
});

describe('isAnswerChecked', () => {
  it.each([
    [true, ['json'], [200, 404]],
    [true, ['json'], [299]],
    [false, ['json'], [300, 404]],
    [false, ['json'], ['200']],
    [false, ['text'], [200]],
    [false, [], [200]],
  ])('is %s for %j sent with %j', (isChecked, formats, statuses) => {
    expect(isAnswerChecked(formats, statuses)).toBe(isChecked);
  });
});

const TEXT = 1;
const NULL = 2;
const MISSING = 3;
const UNKNOWN = 4;
const SONG = 5;
const NAMES = 6;
const FOLDER = 7;
const TEXT_AGAIN = 8;
const LEAD = 9;
const BOOKED = 10;
const TWO = 11;

function composeType(declared: DeclaredType) {
  const type = 100;
  const types = new Map<number, DeclaredType>([
    [TEXT, { kind: 'string' }],
    [NULL, { kind: 'null' }],
    [MISSING, { kind: 'not-sent' }],
    [UNKNOWN, { kind: 'any' }],
    [TEXT_AGAIN, { kind: 'string' }],
    [LEAD, { kind: 'written', written: 'lead' }],
    [BOOKED, { kind: 'written', written: 'booked' }],
    [TWO, { kind: 'written', written: 2 }],
    [type, declared],
  ]);
  const { composed, routes } = composeAnswerShapes(types, [{ route: 'GET /a', type }]);
  const answered = routes['GET /a'];
  return typeof answered === 'number' ? composed[answered] : answered;
}

describe('composeAnswerShapes', () => {
  it.each<[string, DeclaredType, unknown]>([
    ['a text', { kind: 'string' }, 'string'],
    ['what is never sent', { kind: 'not-sent' }, 'any'],
    [
      'a choice',
      { kind: 'choice', members: [TEXT, NULL, TEXT_AGAIN] },
      { oneOf: ['string', 'null'] },
    ],
    ['a choice of one text', { kind: 'choice', members: [TEXT, TEXT_AGAIN, MISSING] }, 'string'],
    ['a choice with an unknown', { kind: 'choice', members: [TEXT, UNKNOWN] }, 'any'],
    ['a choice with a type nobody described', { kind: 'choice', members: [TEXT, 99] }, 'any'],
    ['a choice of nothing sent', { kind: 'choice', members: [MISSING] }, 'any'],
    ['one written value', { kind: 'written', written: true }, { values: [true] }],
    [
      'a closed list of values, always in one order',
      { kind: 'choice', members: [LEAD, TWO, BOOKED, LEAD, MISSING] },
      { values: [2, 'booked', 'lead'] },
    ],
    [
      'a closed list that may be null',
      { kind: 'choice', members: [LEAD, NULL, BOOKED] },
      { oneOf: ['null', { values: ['booked', 'lead'] }] },
    ],
    [
      'a list of one written value',
      { kind: 'list', members: [LEAD] },
      { list: { values: ['lead'] } },
    ],
    ['a list', { kind: 'list', members: [TEXT] }, { list: 'string' }],
    ['a list of mixed places', { kind: 'list', members: [TEXT, NULL] }, { list: 'any' }],
    ['a list of unread items', { kind: 'list', members: [] }, { list: 'any' }],
    ['a record', { kind: 'record', value: NULL }, { record: 'null' }],
    ['a record of what is never sent', { kind: 'record', value: MISSING }, { record: 'any' }],
    ['a record with no field', { kind: 'fields', fields: [] }, { fields: {} }],
  ])('composes %s', (_type, declared, shape) => {
    expect(composeType(declared)).toEqual(shape);
  });

  it('lets a field be absent when it is marked so, may be undefined, or is unknown', () => {
    const orMissing = 101;
    const unread = 102;
    const types = new Map<number, DeclaredType>([
      [TEXT, { kind: 'string' }],
      [MISSING, { kind: 'not-sent' }],
      [UNKNOWN, { kind: 'any' }],
      [orMissing, { kind: 'choice', members: [TEXT, MISSING] }],
      [
        SONG,
        {
          kind: 'fields',
          fields: [
            { name: 'id', type: TEXT, isMarkedOptional: false },
            { name: 'note', type: TEXT, isMarkedOptional: true },
            { name: 'wish', type: orMissing, isMarkedOptional: false },
            { name: 'extra', type: UNKNOWN, isMarkedOptional: false },
            { name: 'unread', type: unread, isMarkedOptional: false },
          ],
        },
      ],
    ]);
    expect(composeAnswerShapes(types, [{ route: 'GET /song', type: SONG }]).composed).toEqual([
      {
        fields: { id: 'string', note: 'string', wish: 'string', extra: 'any', unread: 'any' },
        optional: ['note', 'wish', 'extra', 'unread'],
      },
    ]);
  });

  it('writes no shape for a choice that comes down to one type, or to any', () => {
    const songOrMissing = 101;
    const songOrUnknown = 102;
    const song = { name: 'id', type: TEXT, isMarkedOptional: false };
    const types = new Map<number, DeclaredType>([
      [TEXT, { kind: 'string' }],
      [MISSING, { kind: 'not-sent' }],
      [UNKNOWN, { kind: 'any' }],
      [SONG, { kind: 'fields', fields: [song] }],
      [songOrMissing, { kind: 'choice', members: [SONG, MISSING] }],
      [songOrUnknown, { kind: 'choice', members: [SONG, UNKNOWN] }],
    ]);
    const answers = [
      { route: 'GET /song', type: songOrMissing },
      { route: 'GET /wish', type: songOrUnknown },
    ];
    expect(composeAnswerShapes(types, answers)).toEqual({
      composed: [{ fields: { id: 'string' } }],
      routes: { 'GET /song': 0, 'GET /wish': 'any' },
    });
  });

  it('refers to a type inside itself, and joins the answers of one route', () => {
    const types = new Map<number, DeclaredType>([
      [NAMES, { kind: 'list', members: [FOLDER] }],
      [
        FOLDER,
        { kind: 'fields', fields: [{ name: 'folders', type: NAMES, isMarkedOptional: false }] },
      ],
      [NULL, { kind: 'null' }],
      [TEXT, { kind: 'string' }],
    ]);
    const answers = [
      { route: 'POST /folders', type: FOLDER },
      { route: 'POST /folders', type: NULL },
      { route: 'GET /name', type: TEXT },
      { route: 'GET /names', type: NAMES },
      { route: 'GET /names', type: TEXT },
    ];
    const shapes = composeAnswerShapes(types, answers);
    expect(shapes).toEqual({
      composed: [
        { list: 1 },
        { fields: { folders: 0 } },
        { oneOf: [0, 'string'] },
        { oneOf: [1, 'null'] },
      ],
      routes: { 'GET /name': 'string', 'GET /names': 2, 'POST /folders': 3 },
    });
    expect(Object.keys(shapes.routes)).toEqual(['GET /name', 'GET /names', 'POST /folders']);
  });
});
