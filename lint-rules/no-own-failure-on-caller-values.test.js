import rule from './no-own-failure-on-caller-values.js';
import { createRuleTester } from './rule-tester.js';

const EDITION = '/repo/apps/last-loop-lepin/api/src/edition/edition.service.ts';
const BARS = '/repo/apps/pragma/api/src/bars/bars.service.ts';
const errors = [{ messageId: 'callerValue' }];
const inFunction = (body) => `export async function save(database, input) { ${body} }`;

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-own-failure-on-caller-values', rule, {
  valid: [
    {
      name: 'a refusal with its own class, which reads the saved row',
      code: inFunction(
        "const saved = await find(input.slug); if (saved.status !== 'setup') throw new NotInSetupError();",
      ),
      filename: EDITION,
    },
    {
      name: 'our own failure, read from the database',
      code: inFunction(
        "const kept = await find(input.slug); if (kept === null) throw new Error('gone after its insert');",
      ),
      filename: EDITION,
    },
    {
      name: 'our own failure, read from the environment',
      code: inFunction(
        "const bucket = readBucket(); if (bucket === null) throw new Error('no bucket');",
      ),
      filename: EDITION,
    },
    {
      name: 'a mix of what was sent and what was saved',
      code: inFunction(
        "const count = await add(input); assert(count === input.ids.length, 'lost');",
      ),
      filename: BARS,
    },
    {
      name: 'a row a callback reads',
      code: "export const read = (rows) => rows.map((row) => { if (row.points === null) throw new Error('no points'); });",
      filename: BARS,
    },
    {
      name: 'an error passed on',
      code: "export function read() { try { go(); } catch (error) { if (error.code) throw new Error('x'); } }",
      filename: BARS,
    },
    {
      name: 'a throw without a check',
      code: inFunction("throw new Error('no free code');"),
      filename: BARS,
    },
    {
      name: 'a value that changes on the way',
      code: inFunction("let left = input.count; if (left === 0) throw new Error('none');"),
      filename: BARS,
    },
    {
      name: 'a module constant alone',
      code: "const LIMIT = 3; export function read(input) { if (LIMIT === 0) throw new Error('no limit'); }",
      filename: BARS,
    },
    {
      name: 'a file outside the API',
      code: inFunction("if (input.a > input.b) throw new Error('x');"),
      filename: '/repo/apps/pragma/site/src/main.core.ts',
    },
  ],
  invalid: [
    {
      name: 'the same check after an early return',
      code: inFunction("if (isOrdered(input)) return input; throw new Error('inverted');"),
      filename: BARS,
      errors,
    },
    {
      name: 'the same check on each item of a loop',
      code: "export function save(slots) { for (const slot of slots) { if (slot.from > slot.to) throw new Error('inverted'); } }",
      filename: BARS,
      errors,
    },
    {
      name: 'the same check in a switch',
      code: inFunction("switch (input.a < input.b) { case false: throw new Error('inverted'); }"),
      filename: BARS,
      errors,
    },
    {
      name: 'the same check in a method a function gives back',
      code: "export function createSlots() { return { add(slot) { if (slot.a > slot.b) throw new Error('inverted'); } }; }",
      filename: BARS,
      errors,
    },
    {
      name: 'the same check in a function of a controller',
      code: "function readSlot(slot) { if (slot.a > slot.b) throw new Error('inverted'); return slot; }",
      filename: '/repo/apps/pragma/api/src/bars/bars.controller.ts',
      errors,
    },
    {
      name: 'the line of 12 May',
      code: inFunction(
        "if (input.startsAt.getTime() >= input.endsAt.getTime()) { throw new Error('startsAt must precede endsAt'); }",
      ),
      filename: EDITION,
      errors,
    },
    {
      name: 'the same check as an assert',
      code: inFunction("assert(input.opensAt < input.closesAt, 'opensAt must precede closesAt');"),
      filename: BARS,
      errors,
    },
    {
      name: 'the same check through assert.ok, a TypeError and a named step',
      code: `${inFunction('assert.ok(isOrdered(input));')} export function check({ startsAt, endsAt }) { const isInverted = startsAt > endsAt; if (isInverted) throw TypeError('inverted'); }`,
      filename: '/repo/apps/skull-king/api/src/games/games.core.ts',
      errors: [...errors, ...errors],
    },
    {
      name: 'the same check in an arrow function',
      code: "export const parse = (text) => { if (text === '') { throw new Error('no track point'); } };",
      filename: '/repo/apps/last-loop-lepin/api/src/helpers/gpx/gpx.core.ts',
      errors,
    },
  ],
});
